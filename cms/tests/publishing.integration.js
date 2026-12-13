'use strict';

// Isolated database only. No production database/R2/auth credentials or uploads.
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { randomUUID, createHmac } = require('node:crypto');
const verifyReaderApi = require('./reader.integration');

async function waitFor(check, message) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await check()) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  assert.fail(message);
}

async function main() {
  process.env.NODE_ENV = 'test';
  process.env.STRAPI_TELEMETRY_DISABLED = 'true';
  assert.ok(process.env.DATABASE_URL, 'Set DATABASE_URL to the isolated fixture database');
  const database = new URL(process.env.DATABASE_URL);
  assert.ok(['127.0.0.1', 'localhost'].includes(database.hostname), 'Only the isolated fixture database is allowed');
  assert.equal(database.pathname, '/devotional_publication_test', 'Only the isolated fixture database is allowed');
  const secret = 'synthetic-test-secret-at-least-32-bytes';
  Object.assign(process.env, {
    APP_KEYS: 'synthetic-app-key-one,synthetic-app-key-two',
    ADMIN_JWT_SECRET: 'synthetic-admin-secret-not-used-by-visitors',
    JWT_SECRET: 'synthetic-user-secret-not-used-by-visitors',
    API_TOKEN_SALT: 'synthetic-api-token-salt', TRANSFER_TOKEN_SALT: 'synthetic-transfer-salt',
    ENCRYPTION_KEY: 'synthetic-encryption-key-for-database-testing',
    REVALIDATE_SECRET: secret,
    SITE_TIMEZONE: 'America/New_York',
    HOST: '127.0.0.1',
    PORT: '1341',
  });
  let failDelivery = false;
  let invalidations = 0;
  let warms = 0;
  const acknowledgedRevisions = [];
  let publicationDuringDelivery = false;
  const receiver = createServer(async (req, res) => {
    if (req.method === 'POST' && req.url === '/api/revalidate') {
      let body = ''; for await (const chunk of req) body += chunk;
      const expected = 'sha256=' + createHmac('sha256', secret).update(req.headers['x-devotional-timestamp'] + '.').update(body).digest('hex');
      assert.equal(req.headers['x-devotional-signature'], expected);
      if (failDelivery) { res.writeHead(503).end(); return; }
      // Deterministically exercise the CI race: the real application's queue
      // receives a newer change before the earlier delivery is acknowledged.
      if (!publicationDuringDelivery) {
        publicationDuringDelivery = true;
        await app.eventHub.emit('devotional.content.changed', { model: 'post' });
      }
      invalidations++;
      assert.equal(JSON.parse(body).event, 'devotional.content.changed');
      acknowledgedRevisions.push(JSON.parse(body).revision);
      res.setHeader('Content-Type', 'application/json'); res.end('{"revalidated":true}');
    } else if (req.url === '/') {
      warms++; res.end('Synthetic homepage');
    } else res.writeHead(404).end();
  });
  await new Promise(resolve => receiver.listen(3461, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${receiver.address().port}`;
  process.env.FRONTEND_URL = origin;
  const { createStrapi } = require('@strapi/strapi');
  let app;
  let retry;
  async function load() {
    const instance = createStrapi({ appDir: process.cwd(), distDir: process.cwd() });
    // Capture the actual registered job/queue instead of constructing a second
    // notifier with a separate storage queue against the same database key.
    const tasks = {};
    const add = instance.cron.add;
    instance.cron.add = function (jobs) {
      Object.assign(tasks, jobs);
      return add.call(this, jobs);
    };
    try { await instance.start(); }
    catch (error) { await instance.destroy().catch(() => {}); throw error; }
    instance.cron.add = add;
    assert.equal(typeof tasks.contentCacheRetry?.task, 'function');
    retry = tasks.contentCacheRetry.task;
    // Invoke deterministic fixture actions, without waiting for a real clock tick.
    assert.equal(tasks.contentCacheMorning.options.tz, 'America/New_York');
    assert.equal(instance.config.get('plugin::publisher.components.dateTimePicker.timeZone'), 'America/New_York');
    for (const name of ['contentCacheRetry', 'contentCacheMorning']) instance.cron.remove(name);
    return instance;
  }
  try {
    app = await load();
    const suffix = randomUUID().replaceAll('-', '');
    await verifyReaderApi(app, suffix);
    const file = await app.db.query('plugin::upload.file').create({ data: {
      name: 'Synthetic image', hash: 'fixture-' + suffix, ext: '.png', mime: 'image/png', size: 0.1,
      url: 'https://example.invalid/fixture.png', provider: 'local',
    } });
    // Both custom fields must continue to store HTML in the original text columns.
    const html = '<h2>សេចក្តីសង្ឃឹម</h2><p>ព្រះ​បន្ទូល <strong>hope</strong><br>today</p>' +
      '<figure class="image"><img src="/uploads/sample.png" alt="Sky"><figcaption>Dawn</figcaption></figure>' +
      '<table><tbody><tr><td>One</td><td>Two</td></tr></tbody></table>';
    const resources = app.documents('api::resource.resource');
    const resource = await resources.create({ data: {
      Title: 'Reading notes', Slug: 'notes-' + suffix, Description: html,
    } });
    assert.equal((await resources.findOne({ documentId: resource.documentId })).Description, html);

    const draft = await app.documents('api::post.post').create({ data: {
      Title: 'Synthetic scheduled devotional', Slug: 'fixture-' + suffix,
      Devotional: html, FeaturedImage: file.id,
    } });
    const scheduled = new Date(Date.now() + 1500).toISOString();
    const store = app.store({ type: 'core', name: 'devotional-content-cache', key: 'pending' });
    const before = await store.get();
    const action = await app.plugin('publisher').service('action').create({ data: {
      entityId: draft.documentId, entitySlug: 'api::post.post', mode: 'publish', executeAt: scheduled,
    } });
    await waitFor(async () => !(await app.documents('plugin::publisher.action').findOne({
      documentId: action.documentId,
    })), 'Publisher cron must execute and retire the action');
    const published = await app.documents('api::post.post').findOne({ documentId: draft.documentId, status: 'published' });
    assert.ok(published, 'Publisher must actually publish the fixture draft');
    assert.equal(published.Devotional, html, 'Publishing must preserve the editor HTML');
    assert.equal(new Date(published.DatePublished).toISOString(), scheduled, 'DatePublished must retain the scheduled instant');
    assert.notEqual((await store.get()).revision, before.revision, 'Real scheduler publication must enqueue a refresh');
    await retry();
    const pendingAfterDelivery = await store.get();
    // Strapi can emit another post-commit signal while delivery is in progress.
    // Its newer revision must remain pending; only the sent revision is acked.
    assert.ok(pendingAfterDelivery && pendingAfterDelivery.revision !== acknowledgedRevisions.at(-1), 'A newer publication must remain pending after the earlier revision is acknowledged');
    assert.equal(invalidations, 1); assert.equal(warms, 1);

    // Native publishing/unpublishing, without the Publisher plugin, also signals.
    let nativePublishes = 0; let nativeUnpublishes = 0;
    app.eventHub.on('entry.publish', async () => { nativePublishes++; });
    app.eventHub.on('entry.unpublish', async () => { nativeUnpublishes++; });
    await app.documents('api::post.post').unpublish({ documentId: draft.documentId });
    // Strapi emits these asynchronously after commit, not before the document
    // operation resolves. Wait for the signal and its durable write, not a timer.
    await waitFor(async () => nativeUnpublishes > 0 && await store.get(), 'Native unpublish must enqueue a refresh');
    await retry();
    const publishesBeforeManual = nativePublishes;
    await app.documents('api::post.post').publish({ documentId: draft.documentId });
    await waitFor(async () => nativePublishes > publishesBeforeManual && await store.get(), 'Native publish must enqueue a refresh');
    failDelivery = true;
    await retry();
    const pendingBeforeRestart = await store.get();
    assert.ok(pendingBeforeRestart, 'Failure must leave the real database outbox pending');
    await app.destroy(); app = undefined;
    const { Client } = require('pg');
    const persisted = new Client({ connectionString: process.env.DATABASE_URL });
    await persisted.connect();
    try {
      const result = await persisted.query("SELECT value FROM strapi_core_store_settings WHERE key='core_devotional-content-cache_pending'");
      assert.equal(JSON.parse(result.rows[0].value).revision, pendingBeforeRestart.revision, 'The pending revision must actually survive Strapi shutdown in PostgreSQL');
    } finally { await persisted.end(); }
    app = await load();
    assert.equal((await app.documents('api::resource.resource').findOne({
      documentId: resource.documentId,
    })).Description, html, 'Resource HTML must survive a restart');
    const restartedStore = app.store({ type: 'core', name: 'devotional-content-cache', key: 'pending' });
    assert.ok(await restartedStore.get(), 'A restart must preserve a pending reconciliation');
    failDelivery = false;
    await retry();
    assert.equal(await restartedStore.get(), null);
    console.log(JSON.stringify({ verified: true, checks: ['actual Publisher cron and scheduled DatePublished', 'reader list/detail/search, upload and scoped counter writes', 'native publish/unpublish signals', 'HMAC notification and warm-up', 'PostgreSQL outbox acknowledgement', 'failed delivery retries after Strapi restart'] }));
  } finally {
    if (app) await app.destroy();
    await new Promise(resolve => receiver.close(resolve));
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
