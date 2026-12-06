'use strict';

const { execFile, spawn } = require('node:child_process');
const { mkdtemp, writeFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { promisify } = require('node:util');

const exec = promisify(execFile);
// Two-int keys are scoped to the connected database. The second key serializes settings edits.
const LOCK_NAMESPACE = 0x4261636b;

class BackupError extends Error {}

async function tryLock(knex, { heartbeatInterval = 15000, queryTimeout = 10000 } = {}) {
  const connection = await knex.client.acquireConnection();
  const lost = new AbortController();
  let heartbeatTimer;
  let heartbeat;
  let releasing;

  function loseLock(reason, disconnect = true) {
    if (lost.signal.aborted) return;
    clearTimeout(heartbeatTimer);
    // Knex must discard this session even if the underlying socket is slow to close.
    connection.__knex__disposed = reason.message;
    lost.abort(reason);
    if (disconnect) Promise.resolve().then(() => connection.end()).catch(() => {});
  }

  const lostConnection = () => new BackupError('The database lock connection was lost.');
  const onError = () => loseLock(lostConnection());
  const onEnd = () => loseLock(lostConnection(), false);
  connection.on('error', onError);
  connection.on('end', onEnd);

  async function query(text, values) {
    lost.signal.throwIfAborted();
    let timer;
    let onAbort;
    const cancelled = new Promise((_, reject) => {
      onAbort = () => reject(lost.signal.reason);
      lost.signal.addEventListener('abort', onAbort, { once: true });
      timer = setTimeout(() => {
        loseLock(new BackupError('The database lock connection timed out.'));
      }, queryTimeout);
    });
    try {
      return await Promise.race([Promise.resolve().then(() => connection.query(text, values)), cancelled]);
    } catch {
      loseLock(lostConnection());
      throw lost.signal.reason;
    } finally {
      clearTimeout(timer);
      lost.signal.removeEventListener('abort', onAbort);
    }
  }

  function scheduleHeartbeat() {
    heartbeatTimer = setTimeout(() => {
      heartbeat = query('SELECT 1').then(() => {
        if (!releasing && !lost.signal.aborted) scheduleHeartbeat();
      }, () => {
        // The query already aborted the lock signal and closed the connection.
      });
    }, heartbeatInterval);
    heartbeatTimer.unref();
  }

  async function releaseConnection(unlock) {
    clearTimeout(heartbeatTimer);
    try {
      await heartbeat;
      if (unlock && !lost.signal.aborted) {
        await query('SELECT pg_advisory_unlock($1, 1)', [LOCK_NAMESPACE]);
      }
    } catch {
      // The query already closed the session so it cannot retain the lock in the pool.
    } finally {
      connection.off('error', onError);
      connection.off('end', onEnd);
      await knex.client.releaseConnection(connection);
    }
  }

  try {
    const { rows } = await query('SELECT pg_try_advisory_lock($1, 1) AS locked', [LOCK_NAMESPACE]);
    if (rows[0].locked) {
      scheduleHeartbeat();
      return { connection, query, release: () => releasing ??= releaseConnection(true), signal: lost.signal };
    }
  } catch (error) {
    loseLock(lostConnection());
    await releaseConnection(false);
    throw error;
  }
  await releaseConnection(false);
  return null;
}

function checkVersion(output, serverVersion) {
  const match = /^pg_dump \(PostgreSQL\) (\d+)(?:\.(\d+))?/.exec(output);
  if (!match) throw new BackupError('Could not read the pg_dump version.');
  const server = Number(serverVersion);
  if (!Number.isInteger(server) || server < 90000) {
    throw new BackupError('Could not read the PostgreSQL server version.');
  }
  const clientMajor = Number(match[1]);
  const client = clientMajor * 10000 + (clientMajor < 10 ? Number(match[2]) * 100 : 0);
  const serverMajor = Math.floor(server / 10000);
  const serverSeries = serverMajor < 10 ? Math.floor(server / 100) * 100 : serverMajor * 10000;
  if (client < serverSeries) {
    const label = serverMajor < 10 ? `${serverMajor}.${Math.floor(server / 100) % 100}` : serverMajor;
    throw new BackupError(`pg_dump is too old for PostgreSQL ${label}. Install a matching or newer client.`);
  }
}

const executableEnv = () => ({ PATH: process.env.PATH, LC_ALL: 'C' });

async function assertDumpVersion(query, signal) {
  let output;
  try {
    ({ stdout: output } = await exec('pg_dump', ['--version'], {
      env: executableEnv(), signal, killSignal: 'SIGKILL', timeout: 10000,
    }));
  } catch (error) {
    signal.throwIfAborted();
    throw new BackupError(error.code === 'ENOENT' ? 'pg_dump is missing. Install the PostgreSQL client.' : 'Could not run pg_dump --version.');
  }
  const { rows } = await query('SHOW server_version_num');
  checkVersion(output, rows[0].server_version_num);
}

async function dumpEnvironment(connection) {
  // Use the already connected pg client, including URL overrides and resolved credentials.
  const { host, port, database, user, ssl, sslnegotiation } = connection.connectionParameters;
  const env = {
    ...executableEnv(),
    PGHOST: host, PGPORT: String(port), PGDATABASE: database, PGUSER: user,
    PGPASSWORD: connection.password ?? '', PGPASSFILE: '/dev/null/strapi-backup.pgpass', PGCONNECT_TIMEOUT: '10',
    PGGSSENCMODE: 'disable', PGSSLMODE: 'disable',
  };
  const remove = async () => {
    if (directory) await rm(directory, { recursive: true, force: true });
  };
  let directory;
  if (!ssl) return { env, remove };
  try {
    if (ssl.pfx || ssl.passphrase || ssl.secureContext || ssl.checkServerIdentity) {
      throw new BackupError('pg_dump needs PostgreSQL TLS configured with PEM certificates and standard verification.');
    }
    const verify = ssl.rejectUnauthorized !== false && process.env.NODE_TLS_REJECT_UNAUTHORIZED !== '0';
    env.PGSSLMODE = verify ? 'verify-full' : 'require';
    if (verify) env.PGSSLROOTCERT = 'system';
    env.PGSSLCERTMODE = ssl.cert ? 'allow' : 'disable';
    if (sslnegotiation === 'direct') env.PGSSLNEGOTIATION = 'direct';
    if (ssl.minVersion) env.PGSSLMINPROTOCOLVERSION = ssl.minVersion;
    if (ssl.maxVersion) env.PGSSLMAXPROTOCOLVERSION = ssl.maxVersion;
    if (!verify || ssl.ca || ssl.cert || ssl.key) {
      directory = await mkdtemp(join(tmpdir(), 'strapi-backup-tls-'));
      // libpq treats require like verify-ca if the root certificate file exists.
      if (!verify) env.PGSSLROOTCERT = join(directory, 'unused-ca.pem');
      for (const [field, variable] of [['ca', 'PGSSLROOTCERT'], ['cert', 'PGSSLCERT'], ['key', 'PGSSLKEY']]) {
        if (!ssl[field] || (field === 'ca' && !verify)) continue;
        const file = join(directory, field + '.pem');
        const pem = [ssl[field]].flat().map(value => String(value)).join('\n');
        await writeFile(file, pem, { mode: 0o600 });
        env[variable] = file;
      }
    }
    return { env, remove };
  } catch (error) {
    await remove();
    throw error;
  }
}

function safeStderr(text, secrets) {
  let cleaned = text;
  for (const secret of [...new Set(secrets.filter(Boolean).flatMap(value => [value, encodeURIComponent(value)]))]
    .sort((left, right) => right.length - left.length)) {
    cleaned = cleaned.replaceAll(secret, '[redacted]');
  }
  return cleaned.replace(/postgres(?:ql)?:\/\/[^\s"'<>]+/gi, '[redacted connection string]')
    .replace(/\b(?:password|passfile|secretAccessKey)\s*=\s*(?:'[^']*'|"[^"]*"|[^\s]+)/gi, '[redacted]')
    .replace(/[\x00-\x1f\x7f]+/g, ' ').trim().slice(-400);
}

function startDump(env, secrets) {
  const child = spawn('pg_dump', ['--format=custom', '--no-owner', '--no-privileges'], {
    env, stdio: ['ignore', 'pipe', 'pipe'], shell: false,
  });
  let stderr = '';
  child.stderr.setEncoding('utf8').on('data', chunk => {
    // Suppress oversized diagnostics so truncation cannot reveal a suffix of a secret.
    if (stderr !== null) stderr = stderr.length + chunk.length <= 16384 ? stderr + chunk : null;
  });
  const closed = new Promise(resolve => {
    child.once('error', () => resolve(new BackupError('Could not start pg_dump.')));
    child.once('close', code => {
      const tail = stderr === null ? '' : safeStderr(stderr, [...secrets, env.PGPASSWORD]);
      resolve(code === 0 ? null : new BackupError(`pg_dump failed${tail ? ': ' + tail : '.'}`));
    });
  });
  return {
    stream: child.stdout,
    closed,
    kill() { child.kill('SIGKILL'); },
  };
}

module.exports = { BackupError, LOCK_NAMESPACE, tryLock, checkVersion, assertDumpVersion, dumpEnvironment, safeStderr, startDump };
