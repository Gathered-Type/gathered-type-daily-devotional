'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { issueReaderTokens } = require('../src/lib/reader-tokens');

module.exports = async function verifyReaderApi(app, suffix) {
  const base = 'http://127.0.0.1:1341';
  const tokens = app.service('admin::api-token-content-api');
  const editor = await tokens.create({ name: 'Fixture editor', type: 'full-access', lifespan: null });
  const { STRAPI_API_KEY: read, STRAPI_WRITE_API_KEY: counters } = await issueReaderTokens(app);

  async function request(path, { token, method = 'GET', data, form, status = 200 } = {}) {
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    if (data) headers['Content-Type'] = 'application/json';
    const response = await fetch(base + path, {
      method, headers, body: form || (data && JSON.stringify({ data })),
    });
    const body = response.status === 204 ? {} : await response.json();
    assert.equal(response.status, status, JSON.stringify(body.error || body));
    return body.data;
  }

  const pg = app.db.connection;
  const indexRows = await pg('pg_indexes').select('indexname').where('indexname', 'like', 'idx_devotional_%_trgm');
  assert.equal(indexRows.length, 4, 'Fresh schema has all four search indexes');
  const { rows: [normalized] } = await pg.raw(
    'SELECT normalize_devotional_html(?) AS text', ['<p>one</p><h2>two</h2><br/>three'],
  );
  assert.equal(normalized.text, 'one two three');

  const media = [];
  async function upload(bytes, filename, type, { id, status = 201 } = {}) {
    const form = new FormData();
    form.append('files', new Blob([bytes], { type }), filename);
    const response = await fetch(base + '/api/upload' + (id ? '?id=' + id : ''), {
      method: 'POST', headers: { Authorization: `Bearer ${editor.accessKey}` }, body: form,
    });
    const body = await response.json();
    assert.equal(response.status, status, JSON.stringify(body));
    const file = Array.isArray(body) ? body[0] : body;
    console.log(JSON.stringify({
      upload: filename, declared: type, replacement: Boolean(id), status: response.status,
      contentType: response.headers.get('content-type'), ext: file.ext, mime: file.mime,
    }));
    return file;
  }

  async function verifyMedia(file, ext, type, bytes) {
    assert.equal(file.provider, 'local');
    assert.equal(file.ext, ext);
    assert.ok(file.url.endsWith(ext));
    const response = await fetch(base + file.url);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), type);
    const body = Buffer.from(await response.arrayBuffer());
    if (bytes) assert.deepEqual(body, bytes);
    console.log(JSON.stringify({
      stored: ext, status: response.status, contentType: response.headers.get('content-type'),
      contentLength: response.headers.get('content-length'),
    }));
  }

  const png = readFileSync('favicon.png');
  // A small PCM WAVE file with eight silent 8-bit samples and a complete header.
  const wav = Buffer.from(
    '524946462c00000057415645666d74201000000001000100401f0000401f000001000800' +
    '64617461080000008080808080808080', 'hex',
  );
  const pdf = Buffer.from(
    '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n' +
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n' +
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 72 72] >>\nendobj\n' +
    'xref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n' +
    'trailer\n<< /Root 1 0 R /Size 4 >>\nstartxref\n184\n%%EOF\n',
  );
  try {
    const image = await upload(png, 'fixture-' + suffix + '.html', 'text/html');
    media.push(image);
    await verifyMedia(image, '.png', /^image\/png/);
    const audio = await upload(wav, 'fixture-' + suffix + '.wav', 'audio/wav');
    media.push(audio);
    await verifyMedia(audio, '.wav', /^audio\/(?:x-)?wav(?:e)?$/, wav);
    const document = await upload(pdf, 'fixture-' + suffix + '.pdf', 'application/pdf');
    media.push(document);
    await verifyMedia(document, '.pdf', /^application\/pdf$/, pdf);

    for (const [bytes, filename, type] of [
      ['plain text', 'fixture.txt', 'text/plain'],
      ['plain text', 'fixture.png', 'image/png'],
      ['<p>Example</p>', 'fixture.html', 'text/html'],
      ['<p>Example</p>', 'fixture.html', 'image/png'],
      ['<p>Example</p>', 'fixture.png', 'application/octet-stream'],
      ['<p>Example</p>', 'fixture.pdf', 'application/pdf'],
      ['<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'fixture.svg', 'image/svg+xml'],
      ['<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'fixture.png', 'image/png'],
    ]) {
      await upload(bytes, filename, type, { status: 400 });
    }

    await upload('<p>Example</p>', 'replacement.pdf', 'application/pdf', { id: document.id, status: 400 });
    await verifyMedia(document, '.pdf', /^application\/pdf$/, pdf);
    const replacement = await upload(wav, 'replacement.pdf', 'application/pdf', { id: document.id, status: 200 });
    media[media.indexOf(document)] = replacement;
    assert.equal(replacement.id, document.id);
    await verifyMedia(replacement, '.wav', /^audio\/(?:x-)?wav(?:e)?$/, wav);
    const removed = await fetch(base + document.url);
    assert.equal(removed.status, 404);
    console.log(JSON.stringify({ replacedSuffix: '.pdf', status: removed.status, contentType: removed.headers.get('content-type') }));
    await removed.body?.cancel();

    const makePost = (data, status = 'published') => request('/api/posts?status=' + status, {
      token: editor.accessKey, method: 'POST', status: 201,
      data: { FeaturedImage: image.id, ...data },
    });

    const english = await makePost({
      Title: 'A Lamp for Our Steps', Slug: 'fixture-en-' + suffix,
      Devotional: '<p>Practise patient <strong>kindness</strong> every day.</p>',
    });
    const khmer = await makePost({
      Title: 'សេចក្តីសង្ឃឹមថ្មី', Slug: 'សេចក្តីសង្ឃឹម-' + suffix,
      Devotional: '<p>ព្រះ​បន្ទូលផ្តល់កម្លាំង។</p>',
    });
    const draft = await makePost({ Title: 'Private draft fixture', Slug: 'fixture-draft-' + suffix }, 'draft');
    const resource = await request('/api/resources?status=published', {
      token: editor.accessKey, method: 'POST', status: 201,
      data: { Title: 'Study guide', Slug: 'fixture-guide-' + suffix, Description: '<p>Searchable <em>study</em> notes.</p>' },
    });

    assert.ok((await request('/api/posts', { token: read })).some(post => post.documentId === english.documentId));
    const detail = '/api/posts/' + english.documentId;
    assert.equal((await request(detail + '?populate=FeaturedImage', { token: read })).FeaturedImage.id, image.id);
    const original = await request(detail, { token: read });
    assert.equal(original.Devotional, english.Devotional);
    assert.equal(original.DatePublished, original.publishedAt, 'Default reader date preserves the original publication instant');
    await request('/api/posts/' + draft.documentId + '?status=draft', { token: read, status: 403 });
    await request('/api/posts', { token: counters, status: 403 });

    const searchUrl = (type, term, query = '') =>
      base + `/api/${type}/content-search?search=${encodeURIComponent(term)}${query}`;
    const search = async (type, term, query = '') => {
      const response = await fetch(searchUrl(type, term, query), { headers: { Authorization: `Bearer ${read}` } });
      assert.equal(response.status, 200);
      return response.json();
    };
    for (const type of ['posts', 'resources']) {
      await request(`/api/${type}/content-search?search=fixture`, { status: 403 });
      await request(`/api/${type}/content-search?search=fixture`, { token: counters, status: 403 });
    }
    const preflight = await fetch(searchUrl('posts', 'fixture'), {
      method: 'OPTIONS',
      headers: { Origin: 'https://unlisted.example', 'Access-Control-Request-Method': 'GET' },
    });
    assert.equal(preflight.headers.get('access-control-allow-origin'), null);
    assert.equal(preflight.headers.get('access-control-allow-credentials'), null);
    const registration = await fetch(base + '/api/auth/local/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'Synthetic reader', email: 'reader@example.invalid', password: 'synthetic-only' }),
    });
    assert.equal(registration.status, 400);
    assert.match((await registration.json()).error.message, /register action is currently disabled/i);
    await pg.transaction(async trx => {
      await trx.raw('LOCK TABLE posts IN ACCESS EXCLUSIVE MODE');
      const response = await fetch(searchUrl('posts', 'patient kindness'), {
        headers: { Authorization: `Bearer ${read}` }, signal: AbortSignal.timeout(5000),
      });
      assert.equal(response.status, 503);
      assert.match((await response.json()).error.message, /deadline exceeded/i);
    });
    const hit = (await search('posts', 'PATIENT kindness')).data.find(post => post.documentId === english.documentId);
    assert.equal(hit?.searchText, 'Practise patient kindness every day.');
    assert.ok((await search('posts', 'ព្រះបន្ទូល')).data.some(post => post.documentId === khmer.documentId));
    assert.ok((await search('posts', 'សង្ឃឹមថ្មី')).data.some(post => post.documentId === khmer.documentId));
    assert.equal((await search('posts', 'Private draft fixture')).meta.pagination.total, 0);
    assert.equal((await search('posts', '%')).meta.pagination.total, 0);
    const beyond = await search('posts', 'patient kindness', '&page=99999&pageSize=1');
    assert.deepEqual(beyond.data, []);
    assert.equal(beyond.meta.pagination.total, 0);
    assert.ok((await search('resources', 'STUDY notes')).data.some(resource => resource.Title === 'Study guide'));

    const increment = (kind, token = counters, status = 204, path = detail) =>
      request(path + '/counters/' + kind, { method: 'POST', token, status });
    await increment('views', read, 403);
    await request(detail + '/counters/views', { method: 'POST', status: 403 });
    await request(detail, { method: 'PUT', token: counters, data: { Views: 100 }, status: 403 });
    await increment('views', counters, 404, '/api/posts/' + draft.documentId);
    await increment('title', counters, 404);
    await increment('downloads', counters, 404);
    await increment('audio-plays');
    const resourcePath = '/api/resources/' + resource.documentId;
    await increment('downloads', counters, 204, resourcePath);
    assert.equal((await request(resourcePath, { token: read })).DownloadCount, 1);
    await Promise.all([
      ...Array.from({ length: 12 }, () => increment('views')),
      app.documents('api::post.post').publish({ documentId: english.documentId }),
    ]);
    const published = await request(detail, { token: read });
    assert.equal(published.Views, 12);
    assert.equal(published.AudioPlays, 1);
    assert.equal(published.DatePublished, original.DatePublished, 'Republishing preserves the original reader date');
    assert.equal(published.Title, english.Title);
    await request(detail + '?status=published', {
      method: 'PUT', token: editor.accessKey, data: { Title: 'A Lamp for Our Path' },
    });
    assert.equal((await request(detail, { token: read })).Title, 'A Lamp for Our Path');
    assert.equal((await request(detail, { token: read })).Views, 12);
  } finally {
    for (const file of media) await app.plugin('upload').service('upload').remove(file);
  }
};
