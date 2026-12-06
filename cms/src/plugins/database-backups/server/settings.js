'use strict';

const DAY = 24 * 60 * 60 * 1000;
const TIMEOUT = 60 * 60 * 1000;
const FREQUENCIES = ['off', 'daily', 'weekly', 'monthly'];
const DEFAULTS = { frequency: 'monthly', retention: 12 };
const REQUIRED_STORAGE = [
  'BACKUP_S3_ENDPOINT', 'BACKUP_S3_BUCKET',
  'BACKUP_S3_ACCESS_KEY_ID', 'BACKUP_S3_SECRET_ACCESS_KEY',
];
const DEFAULT_PREFIX = 'daily-devotional';

function storageOptions(env, mediaBucket) {
  const missing = REQUIRED_STORAGE.filter(name => !env[name]?.trim());
  if (missing.length) return { missing };
  const [endpoint, bucket, accessKeyId, secretAccessKey] = REQUIRED_STORAGE.map(name => env[name]);
  let url;
  try { url = new URL(endpoint); } catch { /* Invalid endpoints are reported in Settings. */ }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url?.hostname);
  if (!url || (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
      url.username || url.password || url.search || url.hash) {
    return { error: 'Set BACKUP_S3_ENDPOINT to a valid HTTPS storage endpoint.' };
  }
  if (bucket === mediaBucket) return { error: 'Choose a separate private bucket for backups.' };
  const prefix = env.BACKUP_S3_PREFIX?.trim() || DEFAULT_PREFIX;
  if (prefix.split('/').some(segment => !segment || segment === '.' || segment === '..') ||
      /[\x00-\x1f\x7f]/.test(prefix)) {
    return { error: 'Set BACKUP_S3_PREFIX without leading or trailing slashes or dot segments.' };
  }
  return { options: { endpoint, bucket, accessKeyId, secretAccessKey, prefix, region: env.BACKUP_S3_REGION?.trim() || 'auto' } };
}

function validSettings(value) {
  return FREQUENCIES.includes(value?.frequency) && Number.isInteger(value?.retention) &&
    value.retention >= 1 && value.retention <= 365;
}

function nextDue(frequency, lastSuccess, lastScheduledFailure, now) {
  if (frequency === 'off') return null;
  const next = new Date(lastSuccess?.finishedAt ?? now);
  if (lastSuccess && frequency === 'monthly') {
    const day = next.getUTCDate();
    next.setUTCDate(1);
    next.setUTCMonth(next.getUTCMonth() + 1);
    const lastDay = new Date(next);
    lastDay.setUTCMonth(next.getUTCMonth() + 1, 0);
    next.setUTCDate(Math.min(day, lastDay.getUTCDate()));
  } else if (lastSuccess) {
    next.setTime(next.getTime() + (frequency === 'weekly' ? 7 : 1) * DAY);
  }
  const retry = lastScheduledFailure ? Date.parse(lastScheduledFailure.finishedAt) + 6 * TIMEOUT : 0;
  return new Date(Math.max(next.getTime(), retry));
}

function objectKey(prefix, database, time) {
  const timestamp = time.toISOString().slice(0, 19).replace(/[-:]/g, '');
  return `${prefix}/${database}-${timestamp}Z.dump`;
}

function expiredKeys(keys, prefix, database, retention) {
  if (!Number.isInteger(retention) || retention < 1) return [];
  const start = `${prefix}/${database}-`;
  return [...new Set(keys)].filter(key => {
    if (!key.startsWith(start)) return false;
    const stamp = key.slice(start.length);
    const parts = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z\.dump$/.exec(stamp);
    if (!parts) return false;
    const [, year, month, day, hour, minute, second] = parts;
    const time = new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}Z`);
    return Number.isFinite(time.getTime()) && objectKey(prefix, database, time) === key;
  }).sort().reverse().slice(retention);
}

function readRunState(raw, now) {
  const state = { history: [], ...raw };
  if (!state.running || now.getTime() - Date.parse(state.running.startedAt) < TIMEOUT) return state;
  return finishRun(state, {
    ...state.running,
    status: 'failed',
    finishedAt: new Date(Date.parse(state.running.startedAt) + TIMEOUT).toISOString(),
    error: 'The backup stopped before it finished.',
  });
}

function finishRun(state, run) {
  return {
    running: null,
    history: [run, ...state.history].slice(0, 10),
    lastSuccess: run.status === 'succeeded' ? run : state.lastSuccess,
    lastFailure: run.status === 'failed' ? run : state.lastFailure,
    lastScheduledFailure: run.status === 'failed' && run.trigger === 'scheduled' ? run : state.lastScheduledFailure,
  };
}

module.exports = {
  TIMEOUT, DEFAULTS, storageOptions, validSettings, nextDue, objectKey, expiredKeys, readRunState, finishRun,
};
