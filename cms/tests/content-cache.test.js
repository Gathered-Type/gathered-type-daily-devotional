'use strict';

const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const test = require('node:test');
const { createContentCache, registerContentCache } = require('../src/lib/content-cache');

const secret = 'synthetic-test-secret-at-least-32-bytes';
function fixture() {
  let pending;
  const listeners = new Map();
  const jobs = {};
  const strapi = {
    store: () => ({ get: async () => structuredClone(pending), set: async ({ value }) => { pending = structuredClone(value); }, delete: async () => { pending = undefined; } }),
    log: { info() {}, warn() {}, error() {} },
    eventHub: { on: (name, fn) => listeners.set(name, fn), off: (name) => listeners.delete(name) },
    cron: { add: (tasks) => Object.assign(jobs, tasks), remove: (name) => delete jobs[name] },
  };
  return { strapi, pending: () => pending, listeners, jobs };
}

test('coalesces publications, signs notifications and warms only after invalidation', async () => {
  const f = fixture(); const calls = [];
  const cache = createContentCache({ strapi: f.strapi, secret, origin: 'https://reader.example.org', fetchImpl: async (url, options) => {
    calls.push(url);
    if (options.method === 'POST') {
      const expected = 'sha256=' + createHmac('sha256', secret).update(options.headers['X-Devotional-Timestamp'] + '.').update(options.body).digest('hex');
      assert.equal(options.headers['X-Devotional-Signature'], expected);
      assert.equal(JSON.parse(options.body).event, 'devotional.content.changed');
      assert.deepEqual(Object.keys(JSON.parse(options.body)).sort(), ['event', 'revision']);
    }
    return new Response('{"revalidated":true}');
  } });
  await Promise.all([cache.onPublication({ model: 'post' }), cache.onPublication({ model: 'post' })]);
  await Promise.all([cache.flush(), cache.flush()]);
  assert.deepEqual(calls, ['https://reader.example.org/api/revalidate', 'https://reader.example.org/']);
  assert.equal(f.pending(), undefined);
  await cache.flush(); assert.equal(calls.length, 2);
});

test('failed delivery survives notifier restart and succeeds on retry', async () => {
  const f = fixture();
  const first = createContentCache({ strapi: f.strapi, secret, origin: 'https://reader.example.org', fetchImpl: async () => new Response('', { status: 503 }) });
  await first.markDirty('publication');
  const revision = f.pending().revision;
  await first.flush(); assert.equal(f.pending().revision, revision);
  let calls = 0;
  const restarted = createContentCache({ strapi: f.strapi, secret, origin: 'https://reader.example.org', fetchImpl: async () => { calls++; return new Response('{"revalidated":true}'); } });
  await restarted.flush(); assert.equal(f.pending(), undefined); assert.equal(calls, 2);
});

test('failed homepage warm-up remains pending', async () => {
  const f = fixture();
  const cache = createContentCache({ strapi: f.strapi, secret, origin: 'https://reader.example.org', fetchImpl: async (url) => new Response(url.endsWith('/api/revalidate') ? '{"revalidated":true}' : '', { status: url.endsWith('/api/revalidate') ? 200 : 500 }) });
  await cache.markDirty('publication'); await cache.flush(); assert.ok(f.pending());
});

test('publication during a delivery is not erased by the earlier acknowledgement', async () => {
  const f = fixture(); let changed = false;
  const cache = createContentCache({ strapi: f.strapi, secret, origin: 'https://reader.example.org', fetchImpl: async () => {
    if (!changed) { changed = true; await cache.markDirty('newer-publication'); }
    return new Response('{"revalidated":true}');
  } });
  await cache.markDirty('publication'); const old = f.pending().revision;
  await cache.flush(); assert.notEqual(f.pending().revision, old);
  await cache.flush(); assert.equal(f.pending(), undefined);
});

test('a generic HTTP 200 without the receiver acknowledgement cannot erase a notification', async () => {
  const f = fixture();
  let calls = 0;
  const cache = createContentCache({ strapi: f.strapi, secret, origin: 'https://reader.example.org', fetchImpl: async () => { calls++; return new Response('<html>Wrong route</html>'); } });
  await cache.markDirty('publication'); await cache.flush();
  assert.ok(f.pending()); assert.equal(calls, 1);
});

test('ignores non-public models and rejects destinations that could disclose the secret', async () => {
  const f = fixture();
  const cache = createContentCache({ strapi: f.strapi, secret, origin: 'https://reader.example.org' });
  await cache.onPublication({ model: 'user' }); assert.equal(f.pending(), undefined);
  for (const origin of ['https://reader.example.org/path', 'https://reader.example.org?query=yes', 'http://reader.example.org', 'https://user:pass@127.0.0.1']) {
    assert.throws(() => createContentCache({ strapi: f.strapi, secret, origin }));
  }
});

test('plain HTTP is limited to loopback and private service names', async () => {
  const f = fixture();
  const delivered = [];
  const fetchImpl = async (url) => { delivered.push(url); return new Response('{"revalidated":true}'); };
  for (const origin of ['http://127.0.0.1:3460', 'http://localhost:3460', 'http://web:3460', 'http://devotional-reader:3460']) {
    const cache = createContentCache({ strapi: f.strapi, secret, origin, fetchImpl });
    await cache.markDirty('publication'); await cache.flush();
    assert.equal(delivered.at(-2), origin + '/api/revalidate');
  }
  // Addresses that can leave the private network still need HTTPS.
  for (const origin of ['http://reader.example.org', 'http://web.internal:3460', 'http://10.0.0.5:3460', 'http://192.168.1.20',
    'http://[fd00::5]:3460', 'http://2130706434', 'http://0x0a000005', 'http://1web:3460', 'ftp://web']) {
    assert.throws(() => createContentCache({ strapi: f.strapi, secret, origin }), /FRONTEND_URL/, origin);
  }
});

test('registers publish/unpublish/delete signals, durable startup reconciliation, and the site-local 6 AM safety job', async () => {
  const f = fixture();
  const stop = await registerContentCache(f.strapi, { FRONTEND_URL: 'https://reader.example.org', REVALIDATE_SECRET: secret, SITE_TIMEZONE: 'America/New_York' });
  assert.equal(f.pending().reason, 'startup');
  for (const event of ['entry.publish', 'entry.unpublish', 'entry.delete', 'devotional.content.changed']) assert.ok(f.listeners.has(event));
  assert.equal(f.listeners.has('entry.update'), false); // Views/audio counters must not bust caches.
  assert.deepEqual(f.jobs.contentCacheMorning.options, { rule: '0 0 7 * * *', tz: 'America/New_York' });
  assert.deepEqual(f.jobs.contentCacheRetry.options, { rule: '*/1 * * * *', tz: 'America/New_York' });
  stop(); assert.equal(f.listeners.size, 0); assert.deepEqual(f.jobs, {});
});

test('scheduler notification follows the committed DatePublished update', async () => {
  const hooks = require('../config/plugins')({ env: () => undefined }).publisher.config.hooks;
  const actions = [];
  const publishedAt = '2026-10-27T22:00:00.000Z';
  const strapi = {
    db: { query: () => ({ updateMany: async (params) => actions.push(params) }) },
    eventHub: { emit: async (...args) => actions.push(args) },
  };
  await hooks.afterPublish({ strapi, uid: 'api::post.post', entity: { documentId: 'fixture-17', publishedAt } });
  assert.deepEqual(actions, [
    { where: { documentId: 'fixture-17' }, data: { DatePublished: publishedAt } },
    ['devotional.content.changed', { model: 'post' }],
  ]);
});

test('refresh remains disabled until both settings are present', async () => {
  const f = fixture();
  const logs = [];
  f.strapi.log.info = message => logs.push(message);
  await registerContentCache(f.strapi, { REVALIDATE_SECRET: secret });
  await registerContentCache(f.strapi, { FRONTEND_URL: 'https://reader.example.org' });
  assert.deepEqual(f.jobs, {});
  assert.equal(f.listeners.size, 0);
  assert.ok(logs.every(message => message.includes('Refresh disabled')));
});
