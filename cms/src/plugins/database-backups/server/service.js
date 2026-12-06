'use strict';

const { randomUUID } = require('node:crypto');
const { TIMEOUT, DEFAULTS, storageOptions, nextDue, readRunState, finishRun } = require('./settings');
const { BackupError, LOCK_NAMESPACE, tryLock } = require('./postgres');
const { createStorage, transfer, applyRetention } = require('./transfer');

function backupService({ strapi }, dependencies = {}) {
  const {
    clock = () => new Date(), lock = tryLock,
    storageClient = createStorage, copy = transfer, prune = applyRetention, timeout = TIMEOUT,
  } = dependencies;
  const settingsStore = strapi.store({ type: 'plugin', name: 'database-backups', key: 'settings' });
  const runStore = strapi.store({ type: 'plugin', name: 'database-backups', key: 'runs' });
  const shutdown = new AbortController();
  let active;

  function storage() {
    const upload = strapi.config.get('plugin::upload.providerOptions');
    return storageOptions(process.env, upload?.s3Options?.params?.Bucket ?? upload?.params?.Bucket);
  }

  async function read(now) {
    const [settings, runs] = await Promise.all([settingsStore.get(), runStore.get()]);
    return { settings: settings ?? DEFAULTS, runs: readRunState(runs, now) };
  }

  function due(settings, runs, now) {
    return nextDue(settings.frequency, runs.lastSuccess, runs.lastScheduledFailure, now);
  }

  async function status() {
    const now = clock();
    const { settings, runs } = await read(now);
    const configured = storage();
    return {
      settings,
      storage: { configured: Boolean(configured.options), missing: configured.missing, error: configured.error },
      running: runs.running ?? null,
      lastSuccess: runs.lastSuccess ?? null,
      lastFailure: runs.lastFailure ?? null,
      nextDue: configured.options ? due(settings, runs, now)?.toISOString() ?? null : null,
      history: runs.history,
    };
  }

  async function save(settings) {
    await strapi.db.transaction(async ({ trx }) => {
      // The plugin store's first write is a find followed by insert.
      await trx.raw('SELECT pg_advisory_xact_lock(?, 2)', [LOCK_NAMESPACE]);
      await settingsStore.set({ value: settings });
    });
    return status();
  }

  async function finish(lockHandle, options, settings, runs, started) {
    const timer = new AbortController();
    const deadline = setTimeout(() => timer.abort(new BackupError('The backup timed out.')), timeout);
    const signal = AbortSignal.any([timer.signal, lockHandle.signal, shutdown.signal]);
    let client;
    try {
      let result;
      try {
        client = storageClient(options);
        const bytes = await copy({
          connection: lockHandle.connection, query: lockHandle.query,
          client, options, time: new Date(started.startedAt), signal,
        });
        result = { status: 'succeeded', bytes };
      } catch (error) {
        const reason = error instanceof BackupError ? error.message : 'Backup failed. Check the database and backup storage configuration.';
        result = { status: 'failed', error: reason };
      } finally {
        clearTimeout(deadline);
      }
      const completed = { ...started, ...result, finishedAt: clock().toISOString() };
      if (completed.status === 'succeeded') {
        try {
          await prune(client, options, lockHandle.connection.database, settings.retention,
            AbortSignal.any([lockHandle.signal, shutdown.signal]));
        } catch {
          completed.warning = 'Backup saved, but old backups could not be removed.';
        }
      }
      // If the database session is gone, another instance can own the lock.
      // Leave the old running record for stale-run handling in that case.
      if (!lockHandle.signal.aborted) await runStore.set({ value: finishRun(runs, completed) });
    } finally {
      client?.destroy();
      await lockHandle.release();
    }
  }

  async function start(trigger) {
    const { options } = storage();
    if (!options || shutdown.signal.aborted) return { status: 'unconfigured' };
    const scheduled = trigger === 'scheduled';
    if (scheduled) {
      const now = clock();
      const { settings, runs } = await read(now);
      if (runs.running || settings.frequency === 'off' || due(settings, runs, now) > now) {
        return { status: 'not-due' };
      }
    }
    const lockHandle = await lock(strapi.db.connection);
    if (!lockHandle) return { status: 'already-running' };
    let handedOff = false;
    try {
      const now = clock();
      const { settings, runs } = await read(now);
      if (runs.running) return { status: 'already-running' };
      if (scheduled && (settings.frequency === 'off' || due(settings, runs, now) > now)) {
        return { status: 'not-due' };
      }
      const run = { id: randomUUID(), trigger, startedAt: now.toISOString(), status: 'running' };
      lockHandle.signal.throwIfAborted();
      await runStore.set({ value: { ...runs, running: run } });
      const completion = finish(lockHandle, options, settings, runs, run).catch(() => {
        strapi.log.warn('[database-backups] Could not save the run result or release its lock.');
      }).finally(() => { if (active === completion) active = undefined; });
      active = completion;
      handedOff = true;
      return { status: 'started', id: run.id, completion };
    } finally {
      if (!handedOff) await lockHandle.release();
    }
  }

  async function checkSchedule() {
    try {
      const run = await start('scheduled');
      await run.completion;
    } catch {
      strapi.log.warn('[database-backups] Could not check the backup schedule.');
    }
  }

  async function stop() {
    shutdown.abort(new BackupError('The CMS stopped during the backup.'));
    await active;
  }

  return { status, save, start, checkSchedule, stop };
}

module.exports = backupService;
