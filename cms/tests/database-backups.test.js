'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { EventEmitter } = require('node:events');
const { access } = require('node:fs/promises');
const { Readable, PassThrough } = require('node:stream');
const { test } = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');
const { DEFAULTS, TIMEOUT, expiredKeys, nextDue, objectKey, readRunState, storageOptions, validSettings } =
  require('../src/plugins/database-backups/server/settings');
const { BackupError, LOCK_NAMESPACE, tryLock, checkVersion, dumpEnvironment, safeStderr } = require('../src/plugins/database-backups/server/postgres');
const { transfer, applyRetention } = require('../src/plugins/database-backups/server/transfer');
const backupService = require('../src/plugins/database-backups/server/service');

const now = new Date('2026-02-01T09:12:33.815Z');
const storageEnv = {
  BACKUP_S3_ENDPOINT: 'https://backup-storage.example',
  BACKUP_S3_BUCKET: 'backup-fixture',
  BACKUP_S3_ACCESS_KEY_ID: 'test-backup-key',
  BACKUP_S3_SECRET_ACCESS_KEY: 'test-backup-secret',
  BACKUP_S3_PREFIX: 'fixture',
};
const options = storageOptions(storageEnv).options;
const finished = finishedAt => ({ finishedAt });

test('the initial due time, UTC calendar intervals, and scheduled retry wait', () => {
  assert.equal(nextDue('off', null, null, now), null);
  assert.deepEqual(nextDue('monthly', null, null, now), now);
  assert.equal(nextDue('daily', finished(now.toISOString()), null, now).toISOString(), '2026-02-02T09:12:33.815Z');
  assert.equal(nextDue('weekly', finished(now.toISOString()), null, now).toISOString(), '2026-02-08T09:12:33.815Z');
  assert.equal(nextDue('monthly', finished('2028-01-31T04:00:00Z'), null, now).toISOString(), '2028-02-29T04:00:00.000Z');
  assert.equal(nextDue('monthly', finished('2026-12-31T04:00:00Z'), null, now).toISOString(), '2027-01-31T04:00:00.000Z');
  assert.equal(nextDue('monthly', null, finished('2026-02-01T08:00:00Z'), now).toISOString(), '2026-02-01T14:00:00.000Z');
  assert.equal(nextDue('daily', finished('2026-02-01T07:00:00Z'), finished('2026-02-01T08:00:00Z'), now).toISOString(), '2026-02-02T07:00:00.000Z');
});

test('keys use exact UTC timestamps and retention skips everything outside the naming pattern', () => {
  const current = objectKey('fixture', 'sample.db', now);
  assert.equal(current, 'fixture/sample.db-20260201T091233Z.dump');
  const older = 'fixture/sample.db-20260131T235959Z.dump';
  assert.deepEqual(expiredKeys([
    older, older, current, 'fixture/sampleXdb-20260131T235959Z.dump',
    'fixture/sample.db-20260230T235959Z.dump', 'fixture/sample.db-20260000T235959Z.dump',
    'fixture/sample.db-20260131T235959Z.dump.tmp', 'fixture/nested/sample.db-20260131T235959Z.dump',
    'other/sample.db-20260131T235959Z.dump',
  ], 'fixture', 'sample.db', 1), [older]);
});

test('invalid retention values never select backups for deletion', () => {
  const keys = [objectKey('fixture', 'sample', now), 'fixture/sample-20260131T235959Z.dump'];
  for (const invalid of [undefined, null, 0, -1, 1.5, '1', NaN, Infinity]) {
    assert.deepEqual(expiredKeys(keys, 'fixture', 'sample', invalid), []);
  }
});

function lockFixture(query) {
  const connection = new EventEmitter();
  const calls = [];
  connection.query = async (sql, values) => {
    calls.push([sql, values]);
    return query(sql);
  };
  connection.end = async () => { calls.push(['end']); };
  const knex = { client: {
    async acquireConnection() { return connection; },
    async releaseConnection(released) {
      assert.equal(released, connection);
      calls.push(['release']);
    },
  } };
  return { connection, calls, knex };
}

const acquireSQL = 'SELECT pg_try_advisory_lock($1, 1) AS locked';
const unlockSQL = 'SELECT pg_advisory_unlock($1, 1)';
const acquired = { rows: [{ locked: true }] };

test('tryLock acquires and releases the session once and stops its heartbeat', async () => {
  const fixture = lockFixture(sql => sql === acquireSQL ? acquired : { rows: [{}] });
  const lock = await tryLock(fixture.knex, { heartbeatInterval: 2 });
  assert.equal(lock.connection, fixture.connection);
  await delay(15);
  assert.ok(fixture.calls.some(([sql]) => sql === 'SELECT 1'));
  await Promise.all([lock.release(), lock.release()]);
  assert.deepEqual(fixture.calls[0], [acquireSQL, [LOCK_NAMESPACE]]);
  assert.deepEqual(fixture.calls.slice(-2), [[unlockSQL, [LOCK_NAMESPACE]], ['release']]);
  const count = fixture.calls.length;
  await delay(10);
  assert.equal(fixture.calls.length, count);
  assert.equal(fixture.connection.listenerCount('error'), 0);
  assert.equal(fixture.connection.listenerCount('end'), 0);
  assert.equal(lock.signal.aborted, false);
});

test('tryLock returns a contended connection without unlocking or starting a heartbeat', async () => {
  const fixture = lockFixture(() => ({ rows: [{ locked: false }] }));
  assert.equal(await tryLock(fixture.knex, { heartbeatInterval: 2 }), null);
  await delay(10);
  assert.deepEqual(fixture.calls, [[acquireSQL, [LOCK_NAMESPACE]], ['release']]);
});

test('a connection error aborts the lock signal and disposes of the session', async () => {
  const fixture = lockFixture(() => acquired);
  const lock = await tryLock(fixture.knex);
  fixture.connection.emit('error', new Error('socket error'));
  assert.match(lock.signal.reason.message, /lock connection was lost/);
  await lock.release();
  assert.deepEqual(fixture.calls.slice(1), [['end'], ['release']]);
  assert.ok(fixture.connection.__knex__disposed);
});

test('a heartbeat deadline aborts the lock and releases a black-holed connection', async () => {
  const fixture = lockFixture(sql => sql === acquireSQL ? acquired : new Promise(() => {}));
  const lock = await tryLock(fixture.knex, { heartbeatInterval: 2, queryTimeout: 10 });
  const waited = delay(30);
  await new Promise(resolve => lock.signal.addEventListener('abort', resolve, { once: true }));
  assert.match(lock.signal.reason.message, /lock connection timed out/);
  await lock.release();
  await waited;
  assert.deepEqual(fixture.calls.slice(1), [['SELECT 1', undefined], ['end'], ['release']]);
});

test('lock acquisition, version checks, and unlock queries have driver-independent timeouts', async () => {
  for (const timedOut of [acquireSQL, 'SHOW server_version_num', unlockSQL]) {
    const fixture = lockFixture(sql => sql === timedOut ? new Promise(() => {}) : acquired);
    const attempt = tryLock(fixture.knex, { queryTimeout: 5 });
    if (timedOut === acquireSQL) {
      await assert.rejects(attempt, /lock connection timed out/);
    } else {
      const lock = await attempt;
      if (timedOut !== unlockSQL) await assert.rejects(lock.query(timedOut), /lock connection timed out/);
      await lock.release();
      assert.match(lock.signal.reason.message, /lock connection timed out/);
    }
    assert.deepEqual(fixture.calls.slice(-2), [['end'], ['release']]);
  }
});

test('database client majors are compared and missing or invalid storage stays inactive', () => {
  assert.doesNotThrow(() => checkVersion('pg_dump (PostgreSQL) 18.4 (Homebrew)', '180004'));
  assert.doesNotThrow(() => checkVersion('pg_dump (PostgreSQL) 19beta1', '180004'));
  assert.doesNotThrow(() => checkVersion('pg_dump (PostgreSQL) 18.4', '90602'));
  assert.throws(() => checkVersion('pg_dump (PostgreSQL) 17.9', '180000'), /too old for PostgreSQL 18/);
  assert.throws(() => checkVersion('pg_dump (PostgreSQL) 9.6.3', '180000'), /too old/);
  assert.throws(() => checkVersion('unknown', '180000'), /Could not read the pg_dump version/);
  assert.deepEqual(storageOptions({ BACKUP_S3_BUCKET: storageEnv.BACKUP_S3_BUCKET }).missing, [
    'BACKUP_S3_ENDPOINT', 'BACKUP_S3_ACCESS_KEY_ID', 'BACKUP_S3_SECRET_ACCESS_KEY',
  ]);
  assert.equal(storageOptions(storageEnv, storageEnv.BACKUP_S3_BUCKET).options, undefined);
  assert.equal(storageOptions({ ...storageEnv, BACKUP_S3_PREFIX: '/fixture/' }).options, undefined);
  assert.equal(storageOptions({ ...storageEnv, BACKUP_S3_ENDPOINT: 'http://outside.invalid' }).options, undefined);
  assert.deepEqual(DEFAULTS, { frequency: 'monthly', retention: 12 });
  assert.ok(validSettings({ frequency: 'off', retention: 365 }));
  assert.equal(validSettings({ frequency: 'daily', retention: 1.5 }), false);
  assert.equal(validSettings({ frequency: 'daily', retention: 366 }), false);
});

test('dump environment follows effective PostgreSQL SSL and stderr redacts secrets', async () => {
  const connection = {
    connectionParameters: { host: 'db.example', port: 5433, database: 'sample.db', user: 'cms', ssl: true },
    password: 'synthetic@password',
  };
  const { env } = await dumpEnvironment(connection);
  assert.equal(env.PGSSLMODE, 'verify-full');
  assert.equal(env.PGSSLROOTCERT, 'system');
  assert.equal(env.PGPASSWORD, connection.password);
  connection.connectionParameters.ssl = { rejectUnauthorized: false };
  const insecureTls = await dumpEnvironment(connection);
  try {
    assert.equal(insecureTls.env.PGSSLMODE, 'require');
    await assert.rejects(access(insecureTls.env.PGSSLROOTCERT), { code: 'ENOENT' });
  } finally {
    await insecureTls.remove();
  }
  connection.connectionParameters.ssl = false;
  assert.equal((await dumpEnvironment(connection)).env.PGSSLMODE, 'disable');
  const exampleURL = new URL('postgresql://cms@db.example/sample');
  exampleURL.password = randomUUID();
  const cleansed = safeStderr(
    `pg_dump: synthetic@password synthetic%40password test-backup-key ${exampleURL.href}`,
    [connection.password, options.accessKeyId],
  );
  assert.equal(cleansed, 'pg_dump: [redacted] [redacted] [redacted] [redacted connection string]');
});

test('a crashed run expires at the timeout and scheduled failures back off from expiry', () => {
  const startedAt = new Date(now.getTime() - TIMEOUT).toISOString();
  const runs = { running: { id: 'k', trigger: 'scheduled', status: 'running', startedAt } };
  assert.equal(readRunState(runs, new Date(now.getTime() - 1)).running.id, 'k');
  const expired = readRunState(runs, now);
  assert.equal(expired.running, null);
  assert.equal(expired.lastFailure.finishedAt, now.toISOString());
  assert.equal(expired.lastScheduledFailure.id, 'k');
  assert.equal(expired.history[0].status, 'failed');
});

function transferFixture({ exitError, empty, failUpload, hanging, occupied, multipart, verificationFailures = 0, failCleanup } = {}) {
  const commands = [];
  let headChecks = 0;
  let childKilled = false;
  let bytes = 0;
  const signal = new AbortController();
  const partSize = 16 * 1024 * 1024;
  const child = hanging ? new PassThrough() : Readable.from(
    multipart ? [Buffer.alloc(partSize), Buffer.from('PGDMP')] : [Buffer.from('PGDMP')],
  );
  if (hanging) {
    child.write(Buffer.alloc(partSize));
    child.write(Buffer.from('PGDMP'));
  }
  let partSent;
  const firstPart = new Promise(resolve => { partSent = resolve; });
  const client = {
    config: {
      endpoint: async () => ({ hostname: 'backup-storage.example', protocol: 'https:' }),
      requestChecksumCalculation: async () => 'WHEN_REQUIRED',
    },
    async send(command) {
      const name = command.constructor.name;
      commands.push([name, command.input.Key]);
      if (name === 'HeadObjectCommand') {
        if (headChecks++ < (occupied ? 2 : 1)) {
          if (occupied && headChecks === 1) return { ContentLength: 103 };
          throw Object.assign(new Error('missing'), { $metadata: { httpStatusCode: 404 } });
        }
        if (verificationFailures-- > 0) throw new Error('internal storage error');
        return { ContentLength: empty ? 0 : bytes };
      }
      if (name === 'CreateMultipartUploadCommand') return { UploadId: 'multipart-fixture' };
      if (name === 'UploadPartCommand' || name === 'PutObjectCommand') {
        bytes += command.input.Body.length;
        if (name === 'UploadPartCommand') partSent();
        return { ETag: '"fixture-etag"' };
      }
      if (name === 'CompleteMultipartUploadCommand' && failUpload) throw new Error('sensitive-sdk-error');
      return {};
    },
  };
  const run = () => transfer({
    connection: { database: 'sample' }, options, client, time: now, signal: signal.signal,
    verifyVersion: async () => {},
    prepareEnvironment: async () => ({ env: {}, remove() { if (failCleanup) throw new Error('cannot remove temp TLS files'); } }),
    spawnDump: () => ({
      stream: child,
      closed: Promise.resolve(exitError ? new BackupError('pg_dump failed: fixture') : null),
      kill: () => { childKilled = true; },
    }),
  });
  return { run, signal, firstPart, commands, killed: () => childKilled };
}

test('transfer verifies a nonempty object and skips an occupied timestamp', async () => {
  const run = transferFixture({ occupied: true });
  assert.equal(await run.run(), 5);
  assert.deepEqual(run.commands.map(([name]) => name), [
    'HeadObjectCommand', 'HeadObjectCommand', 'PutObjectCommand', 'HeadObjectCommand',
  ]);
  assert.equal(run.commands[2][1], 'fixture/sample-20260201T091234Z.dump');
  assert.equal(run.killed(), false);
});

test('the real SDK uploads and completes multipart objects before verification', async () => {
  const run = transferFixture({ multipart: true });
  assert.equal(await run.run(), 16 * 1024 * 1024 + 5);
  assert.deepEqual(run.commands.map(([name]) => name), [
    'HeadObjectCommand', 'CreateMultipartUploadCommand', 'UploadPartCommand', 'UploadPartCommand',
    'CompleteMultipartUploadCommand', 'HeadObjectCommand',
  ]);
});

test('the real SDK aborts a mid-stream pg_dump failure without completing or deleting an object', async () => {
  const run = transferFixture({ multipart: true, exitError: true });
  await assert.rejects(run.run(), /pg_dump failed: fixture/);
  assert.deepEqual(run.commands.map(([name]) => name), [
    'HeadObjectCommand', 'CreateMultipartUploadCommand', 'UploadPartCommand', 'AbortMultipartUploadCommand',
  ]);
});

test('a lost multipart completion response aborts the session and preserves a nonempty object', async () => {
  const run = transferFixture({ multipart: true, failUpload: true });
  await assert.rejects(run.run(), /Backup upload failed/);
  assert.deepEqual(run.commands.map(([name]) => name), [
    'HeadObjectCommand', 'CreateMultipartUploadCommand', 'UploadPartCommand', 'UploadPartCommand',
    'CompleteMultipartUploadCommand', 'HeadObjectCommand', 'AbortMultipartUploadCommand',
  ]);
  assert.ok(run.killed());
});

test('transient verification and TLS cleanup failures leave the completed object intact', async () => {
  const run = transferFixture({ verificationFailures: 1, failCleanup: true });
  assert.equal(await run.run(), 5);
  assert.deepEqual(run.commands.map(([name]) => name), [
    'HeadObjectCommand', 'PutObjectCommand', 'HeadObjectCommand', 'HeadObjectCommand',
  ]);
});

test('a completed object that cannot be verified is kept and recorded by key', async t => {
  const run = transferFixture({ verificationFailures: 3 });
  const { api, restore } = serviceFixture(storageEnv, {
    lock: async () => ({
      connection: { database: 'sample' }, signal: new AbortController().signal, release: async () => {},
    }),
    storageClient: () => ({ destroy() {} }),
    copy: run.run,
    prune: () => assert.fail('unverified backups must not trigger retention'),
  });
  t.after(restore);
  const attempt = await api.start('manual');
  await attempt.completion;
  const failure = (await api.status()).lastFailure;
  assert.equal(failure.status, 'failed');
  assert.equal(failure.error, 'Backup uploaded but could not be verified: fixture/sample-20260201T091233Z.dump');
  assert.deepEqual(run.commands.map(([name]) => name), [
    'HeadObjectCommand', 'PutObjectCommand', 'HeadObjectCommand', 'HeadObjectCommand', 'HeadObjectCommand',
  ]);
});

test('verification deletes an object confirmed to have zero bytes', async () => {
  const run = transferFixture({ empty: true });
  await assert.rejects(run.run(), /uploaded backup was empty/);
  assert.equal(run.commands.at(-1)[0], 'DeleteObjectCommand');
});

test('a deadline kills a stuck dump and aborts its real multipart upload', async () => {
  const run = transferFixture({ hanging: true });
  const result = run.run();
  await run.firstPart;
  run.signal.abort(new BackupError('The backup timed out.'));
  await assert.rejects(result, /timed out/);
  assert.deepEqual(run.commands.map(([name]) => name), [
    'HeadObjectCommand', 'CreateMultipartUploadCommand', 'UploadPartCommand', 'AbortMultipartUploadCommand',
  ]);
  assert.ok(run.killed());
});

test('retention paginates and deletes only older matching keys', async () => {
  const old = 'fixture/sample-20260131T091233Z.dump';
  const deleted = [];
  const client = {
    async send(command) {
      if (command.constructor.name === 'DeleteObjectCommand') {
        deleted.push(command.input.Key);
        return {};
      }
      assert.equal(command.input.Prefix, 'fixture/sample-');
      return command.input.ContinuationToken
        ? { Contents: [{ Key: 'fixture/sample-preview.dump' }, { Key: objectKey('fixture', 'sample', now) }] }
        : { Contents: [{ Key: old }], NextContinuationToken: 'next-page' };
    },
  };
  await applyRetention(client, options, 'sample', 1);
  assert.deepEqual(deleted, [old]);
});

function serviceFixture(env, dependencies) {
  const values = {};
  const logs = [];
  const strapi = {
    db: {},
    config: { get() {} },
    log: { warn: message => logs.push(message) },
    store({ key }) {
      return { get: async () => values[key], set: async ({ value }) => { values[key] = value; } };
    },
  };
  const saved = Object.fromEntries(Object.keys(storageEnv).map(key => [key, process.env[key]]));
  for (const key of Object.keys(storageEnv)) delete process.env[key];
  Object.assign(process.env, env);
  const api = backupService({ strapi }, { clock: () => now, ...dependencies });
  function restore() {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  return { api, values, logs, restore };
}

test('unconfigured storage never acquires a lock or touches the schedule', async t => {
  const { api, values, restore } = serviceFixture({}, { lock: () => assert.fail('must not acquire lock') });
  t.after(restore);
  assert.deepEqual(await api.start('manual'), { status: 'unconfigured' });
  await api.checkSchedule();
  assert.deepEqual(values, {});
  assert.equal((await api.status()).storage.configured, false);
});

test('the advisory lock rejects a second run, and failed retention leaves a successful backup', async t => {
  let locked = false;
  let finishCopy;
  const { api, restore } = serviceFixture(storageEnv, {
    lock: async () => {
      if (locked) return null;
      locked = true;
      return {
        connection: { database: 'sample' }, signal: new AbortController().signal,
        release: async () => { locked = false; },
      };
    },
    storageClient: () => ({ destroy() {} }),
    copy: () => new Promise(resolve => { finishCopy = resolve; }),
    prune: async () => { throw new Error('internal storage error'); },
  });
  t.after(restore);
  const first = await api.start('manual');
  assert.equal(first.status, 'started');
  assert.equal((await api.status()).running.id, first.id);
  assert.deepEqual(await api.start('manual'), { status: 'already-running' });
  finishCopy(123);
  await first.completion;
  const status = await api.status();
  assert.equal(status.lastSuccess.bytes, 123);
  assert.match(status.history[0].warning, /old backups could not be removed/);
  assert.equal(status.lastFailure, null);
  assert.equal(status.running, null);
  assert.equal(locked, false);
});

test('manual backup ignores the scheduled backoff and an off schedule', async t => {
  const { api, values, restore } = serviceFixture(storageEnv, {
    lock: async () => ({
      connection: { database: 'sample' }, signal: new AbortController().signal, release: async () => {},
    }),
    storageClient: () => ({ destroy() {} }),
    copy: async () => { throw new BackupError('pg_dump is missing.'); },
  });
  t.after(restore);
  await api.checkSchedule();
  assert.equal((await api.status()).lastFailure.error, 'pg_dump is missing.');
  assert.equal((await api.start('scheduled')).status, 'not-due');
  values.settings = { frequency: 'off', retention: 12 };
  assert.equal((await api.start('scheduled')).status, 'not-due');
  const manual = await api.start('manual');
  assert.equal(manual.status, 'started');
  await manual.completion;
  assert.equal((await api.status()).lastFailure.trigger, 'manual');
});

test('the configured checkout exposes only super-admin routes and keeps its menu permission internal', async () => {
  const plugin = require('../src/plugins/database-backups/strapi-server');
  const granted = [];
  const removed = [];
  let reset;
  let assigned = [{ id: 10, role: { id: 2 } }];
  const strapi = {
    admin: { services: {
      permission: {
        actionProvider: { registerMany(actions) {
          assert.equal(actions[0].section, 'internal');
          assert.equal(actions[0].uid, 'manage');
        } },
        async findMany({ where }) {
          assert.equal(where.action, 'plugin::database-backups.manage');
          return assigned;
        },
        async deleteByIds(ids) {
          removed.push(...ids);
          assigned = assigned.filter(item => !ids.includes(item.id));
        },
      },
      role: {
        hooks: { willResetSuperAdminPermissions: { register(fn) { reset = fn; } } },
        async getSuperAdmin() { return { id: 1 }; },
        async addPermissions(roleId, permissions) {
          granted.push({ roleId, permissions });
          assigned.push({ id: 11, role: { id: roleId } });
        },
      },
    } },
    db: { transaction: fn => fn({ trx: { async raw() {} } }) },
  };
  await plugin.register({ strapi });
  const otherPermissions = [{ action: 'unrelated' }];
  assert.equal(await reset(otherPermissions), otherPermissions);
  await reset(otherPermissions);
  assert.deepEqual(granted, [{ roleId: 1, permissions: [{ action: 'plugin::database-backups.manage' }] }]);
  assert.deepEqual(removed, [10]);
  assert.deepEqual(Object.keys(plugin.routes), ['admin']);
  for (const route of plugin.routes.admin.routes) {
    assert.deepEqual(route.config.auth.strategies, ['admin']);
    assert.deepEqual(route.config.policies, ['plugin::database-backups.super-admin']);
  }
  const policy = plugin.policies['super-admin'];
  assert.equal(policy({ state: {} }), false);
  assert.equal(policy({ state: { user: { roles: [{ code: 'strapi-editor' }] } } }), false);
  assert.equal(policy({ state: { user: { roles: [{ code: 'strapi-super-admin' }] } } }), true);
});
