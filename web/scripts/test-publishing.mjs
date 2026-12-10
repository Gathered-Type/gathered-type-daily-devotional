// Real Next.js production-build smoke test. All content and credentials are
// synthetic; the API binds to loopback and never contacts production Strapi.
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { once } from "node:events";
import { createContent, createFixtureCms, fixtureSecret } from "./fixture-cms.mjs";

const require = createRequire(import.meta.url);
const content = createContent("en");
const [yesterday, , today] = content.posts;
today.Slug = "fixture-3-é";
const publishedPath = `/2024/01/03/${encodeURIComponent(today.Slug)}`;
const [resource] = content.resources;
resource.Slug = "fixture-guide-é";
const resourcePath = `/resources/${encodeURIComponent(resource.Slug)}`;
// Next persists fetch responses across builds. Each run uses a new cache key.
const token = `synthetic-${randomUUID()}`;
const fixture = createFixtureCms("en", "empty", { token });
const api = fixture.server;
fixture.setContent({ ...content, posts: [yesterday] });
const port = 3460;
const apiPort = 1342;
const origin = `http://127.0.0.1:${port}`;
const env = {
  PATH: process.env.PATH,
  STRAPI_API_URL: `http://127.0.0.1:${apiPort}`,
  STRAPI_API_KEY: token,
  REVALIDATE_SECRET: fixtureSecret,
  SITE_TIMEZONE: "Asia/Bangkok",
  SITE_NAME: "Fixture Devotional",
  NEXT_PUBLIC_SERVER_URL: origin,
  NEXT_PUBLIC_SITE_LOCALE: "en-GB",
  NEXT_PUBLIC_GA_ID: "G-FIXTURE001",
  NEXT_TELEMETRY_DISABLED: "1",
  NODE_ENV: "production",
};
// One build serves any site, so the build sees another site's settings and no
// CMS. None of them may reach a response from the started server.
const buildEnv = {
  PATH: process.env.PATH,
  SITE_NAME: "Build Only Name",
  SITE_IMAGE_ORIGINS: "https://build-only-media.example.org",
  NEXT_PUBLIC_SERVER_URL: "https://build-only.example.org",
  NEXT_PUBLIC_SITE_LOCALE: "km",
  NEXT_PUBLIC_CONTENT_LOCALE: "km",
  NEXT_PUBLIC_GA_ID: "G-BUILDONLY1",
  NEXT_TELEMETRY_DISABLED: "1",
  NODE_ENV: "production",
};
const buildOnly = /build-only|Build Only Name|G-BUILDONLY1|lang="km"/;
let next;
try {
  api.listen(apiPort, "127.0.0.1");
  await once(api, "listening");
  const build = spawn(process.execPath, ["scripts/build.mjs"], { env: buildEnv, stdio: "inherit" });
  const [code] = await once(build, "exit");
  assert.equal(code, 0, "Production build failed");
  next = spawn(process.execPath, [require.resolve("next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", String(port)], { env, stdio: "inherit" });
  const get = async (path) => {
    const response = await fetch(origin + path, { signal: AbortSignal.timeout(30000) });
    const text = await response.text();
    assert.ok(!buildOnly.test(text), `${path} must not carry a build-time setting`);
    return { status: response.status, headers: response.headers, text };
  };
  let started = false;
  for (let i = 0; i < 100; i++) {
    try { if ((await get("/api/health")).status === 200) { started = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(started, "Production server failed to start");
  const old = await get("/");
  assert.equal(old.status, 200);
  assert.ok(old.text.includes(yesterday.Title));
  assert.ok(!old.text.includes(today.Title));
  for (const setting of ['<html lang="en-GB"', "<title>Fixture Devotional</title>", "G-FIXTURE001", `rel="canonical" href="${origin}"`]) {
    assert.ok(old.text.includes(setting), `Homepage must use the start-up setting ${setting}`);
  }
  assert.ok((await get("/manifest.webmanifest")).text.includes('"lang":"en-GB"'));
  // Allowed image origins also come from the started server's settings.
  const optimized = (source) => get(`/_next/image?url=${encodeURIComponent(source)}&w=640&q=75`);
  assert.equal((await optimized(`${env.STRAPI_API_URL}/uploads/fixture.png`)).status, 200);
  assert.equal((await optimized("https://build-only-media.example.org/uploads/fixture.png")).status, 400);
  const readsBeforeHits = fixture.reads;
  await get("/"); await get("/");
  assert.equal(fixture.reads, readsBeforeHits, "Cached homepage must avoid new Strapi reads");
  const noindex = /<meta name="robots" content="[^"]*noindex/;
  // App Router not-found responses can be streamed with HTTP 200. Verify the
  // missing-page state, then its removal, rather than assuming a status code.
  for (const path of ["/2024/01/03", publishedPath]) {
    const missing = await get(path);
    assert.ok(missing.status === 404 || noindex.test(missing.text), "Expected a missing-page state");
  }
  assert.ok(!(await get("/sitemap.xml")).text.includes("fixture-3"));

  // Scheduling publishes a draft; the site should remain cached until notified.
  fixture.setContent(content);
  assert.ok(!(await get("/")).text.includes(today.Title));
  const timestamp = String(Math.floor(Date.now() / 1000));
  const body = JSON.stringify({ event: "devotional.content.changed", revision: "synthetic-publication" });
  const signature = createHmac("sha256", fixtureSecret).update(timestamp + ".").update(body).digest("hex");
  const headers = { "Content-Type": "application/json", "X-Devotional-Timestamp": timestamp, "X-Devotional-Signature": "sha256=" + signature };
  const unauthorized = await fetch(origin + "/api/revalidate", { method: "POST", body });
  assert.equal(unauthorized.status, 401);
  await unauthorized.arrayBuffer();
  assert.ok(!(await get("/")).text.includes(today.Title));
  const invalidated = await fetch(origin + "/api/revalidate", { method: "POST", headers, body });
  assert.equal(invalidated.status, 200);
  assert.deepEqual(await invalidated.json(), { revalidated: true });
  const duplicate = await fetch(origin + "/api/revalidate", { method: "POST", headers, body });
  assert.equal(duplicate.status, 200);
  assert.deepEqual(await duplicate.json(), { revalidated: true, duplicate: true });
  assert.ok((await get("/robots.txt")).text.includes(origin + "/sitemap.xml"));
  const fresh = await get("/"); // Same warm-up performed by Strapi after delivery.
  assert.equal(fresh.status, 200);
  assert.ok(fresh.text.includes(today.Title), "First homepage warm-up must show new publication");
  assert.ok(fresh.text.includes("2024-01-03"), "Publication instant must use the configured calendar day");
  for (const path of ["/2024/01/03", publishedPath]) {
    const restored = await get(path);
    assert.equal(restored.status, 200);
    assert.ok(restored.text.includes(today.Title), "Published article must replace the missing-page state");
    assert.ok(!noindex.test(restored.text), "Cached missing-page robots metadata must be cleared");
  }
  assert.ok((await get("/archive")).text.includes(today.Title));
  assert.ok((await get("/sitemap.xml")).text.includes(publishedPath));
  const book = await get(resourcePath);
  assert.equal(book.status, 200);
  assert.ok(book.text.includes(resource.Title) && !noindex.test(book.text), "Resource slugs with accents must resolve");
  const audioPath = `/api/audio/${encodeURIComponent(today.Slug)}`;
  const audio = await get(audioPath);
  assert.equal(audio.status, 200);
  assert.equal(audio.headers.get("content-type"), "audio/mpeg");
  assert.equal(audio.text, "fixture audio");
  const range = await fetch(origin + audioPath, { headers: { Range: "bytes=0-3" } });
  assert.equal(range.status, 206);
  assert.equal(await range.text(), "fixt");
  assert.equal((await get("/api/audio/unpublished")).status, 404);
  assert.ok((await get("/search?q=quiet")).text.includes(publishedPath));
  assert.ok((await get("/resources?q=prayer")).text.includes(resourcePath));
  // Encoded public slugs cannot inject/override a Strapi publication filter.
  await get(publishedPath + "%26status%3Ddraft");
  await get("/resources/fixture%26status%3Ddraft");
  const readsAfterWarm = fixture.reads;
  await get("/"); await get("/");
  assert.equal(fixture.reads, readsAfterWarm, "Published homepage must be cached again after warming");
  const asset = fresh.text.match(/(?:src|href)="(\/_next\/static\/[^"?]+\.js)/)?.[1];
  assert.ok(asset, "Expected a Next.js static asset");
  const staticFile = await get(asset);
  assert.equal(staticFile.status, 200);
  assert.ok(staticFile.headers.get("cache-control")?.includes("immutable"));
  // Both public search pages share the same per-visitor search budget.
  for (let remaining = 18; remaining > 0; remaining--) {
    assert.equal((await get("/search?q=quiet")).status, 200);
  }
  const limited = await get("/resources?q=prayer");
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get("retry-after")) > 0);
  assert.equal((await get("/resources")).status, 200);
  console.log(JSON.stringify({ verified: true, checks: ["cached homepage avoids API reads", "signed publication refresh", "homepage warm", "empty day and missing article recover", "configured publication timezone", "archive and sitemap refresh", "non-ASCII slugs", "same-origin published audio and byte ranges", "search response contract and rate limit", "static assets stay cacheable", "settings read at start-up, none from the build"] }));
} finally {
  if (next && next.exitCode === null) {
    next.kill("SIGTERM");
    await once(next, "exit");
  }
  if (api.listening) await new Promise((resolve) => api.close(resolve));
}
