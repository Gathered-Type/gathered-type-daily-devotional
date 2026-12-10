'use strict';

const { createHmac, randomUUID } = require('node:crypto');

const PUBLIC_MODELS = new Set(['post', 'resource', 'author', 'tag', 'category']);
const PUBLICATION_EVENTS = ['entry.publish', 'entry.unpublish', 'entry.delete'];
const CONTENT_CHANGED = 'devotional.content.changed';
const { getSiteTimezone } = require('./site-timezone');

function frontendOrigin(value) {
  const url = new URL(value);
  const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  // A name without a dot, such as a Compose service name, is resolved on the
  // private network this server is attached to, not on the public internet.
  const isPrivateName = /^[a-z][a-z0-9_-]*$/.test(url.hostname);
  const localHttp = url.protocol === 'http:' && (isLoopback || isPrivateName);
  if ((url.protocol !== 'https:' && !localHttp) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('FRONTEND_URL must be an HTTPS origin, or an HTTP origin on loopback or a private service name');
  }
  return url.origin;
}

function createContentCache({ strapi, origin, secret, fetchImpl = fetch }) {
  origin = frontendOrigin(origin);
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error('REVALIDATE_SECRET must be at least 32 bytes');
  const store = strapi.store({ type: 'core', name: 'devotional-content-cache', key: 'pending' });
  // Serialize store operations in this single Strapi instance. Network requests
  // stay outside the queue so edits during delivery can enqueue a newer revision.
  let storage = Promise.resolve();
  let delivering;
  const serial = (fn) => {
    const result = storage.then(fn);
    storage = result.catch(() => {});
    return result;
  };

  function markDirty(reason) {
    return serial(() => store.set({ value: { revision: randomUUID(), reason, requestedAt: new Date().toISOString() } }));
  }

  async function send(pending) {
    const body = JSON.stringify({ event: CONTENT_CHANGED, revision: pending.revision });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = createHmac('sha256', secret).update(timestamp + '.').update(body).digest('hex');
    const response = await fetchImpl(origin + '/api/revalidate', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: { 'Content-Type': 'application/json', 'X-Devotional-Timestamp': timestamp, 'X-Devotional-Signature': 'sha256=' + signature },
      body,
    });
    const acknowledgement = await response.text();
    if (!response.ok) throw new Error('Revalidation HTTP ' + response.status);
    if (JSON.parse(acknowledgement)?.revalidated !== true) throw new Error('Missing revalidation acknowledgement');

    // Regenerate the homepage now, so the first reader need not warm it.
    // No production content is sent in the webhook or persisted in the outbox.
    const warm = await fetchImpl(origin + '/', {
      redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { 'User-Agent': 'Daily-Devotional-Cache-Warmer/1.0' },
    });
    await warm.arrayBuffer();
    if (!warm.ok) throw new Error('Homepage warm HTTP ' + warm.status);
  }

  async function flush() {
    if (delivering) return delivering;
    delivering = (async () => {
      try {
        const pending = await serial(() => store.get());
        if (!pending) return;
        await send(pending);
        await serial(async () => {
          const latest = await store.get();
          // A publication while we were delivering still needs its own refresh.
          if (latest?.revision === pending.revision) await store.delete();
        });
        strapi.log.info('[content-cache] Frontend invalidated and homepage warmed');
      } catch {
        // Keep the outbox in Strapi's existing core store across restarts.
        // Do not fail publication or log the shared secret/request payload.
        strapi.log.warn('[content-cache] Refresh pending; retrying next minute');
      }
    })();
    try { await delivering; } finally { delivering = undefined; }
  }

  async function onPublication(event) {
    if (!PUBLIC_MODELS.has(event?.model)) return;
    try { await markDirty('publication'); }
    catch { strapi.log.error('[content-cache] Could not persist refresh; time-based ISR remains the fallback'); }
  }

  return { markDirty, flush, onPublication };
}

async function registerContentCache(strapi, env = process.env) {
  if (!env.FRONTEND_URL || !env.REVALIDATE_SECRET) {
    strapi.log.info('[content-cache] Refresh disabled. Set FRONTEND_URL and REVALIDATE_SECRET to enable it.');
    return () => {};
  }
  const timezone = getSiteTimezone(env.SITE_TIMEZONE || 'UTC');
  const cache = createContentCache({ strapi, origin: env.FRONTEND_URL, secret: env.REVALIDATE_SECRET });
  for (const event of [...PUBLICATION_EVENTS, CONTENT_CHANGED]) strapi.eventHub.on(event, cache.onPublication);
  // Reconcile a missed event after a restart, after Strapi becomes ready.
  await cache.markDirty('startup');
  strapi.cron.add({
    contentCacheRetry: {
      task: () => cache.flush(),
      options: { rule: '*/1 * * * *', tz: timezone },
    },
    contentCacheMorning: {
      task: async () => { await cache.markDirty('morning-safety'); await cache.flush(); },
      options: { rule: '0 0 7 * * *', tz: timezone },
    },
  });
  return () => {
    for (const event of [...PUBLICATION_EVENTS, CONTENT_CHANGED]) strapi.eventHub.off(event, cache.onPublication);
    strapi.cron.remove('contentCacheRetry');
    strapi.cron.remove('contentCacheMorning');
  };
}

module.exports = { createContentCache, registerContentCache };
