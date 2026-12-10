import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

export const fixtureToken = "synthetic-build-only";
export const fixtureSecret = "synthetic-test-secret-at-least-32-bytes";

export function createContent(locale) {
  const isKhmer = locale === "km";
  const titles = isKhmer
    ? ["ព្រះគុណសម្រាប់ដំណើរ", "រៀនរង់ចាំ", "ទុកចិត្តដោយស្ងប់ស្ងាត់"]
    : ["Grace for the Road", "Learning to Wait", "A Quiet Trust"];
  const author = { Name: isKhmer ? "អ្នកនិពន្ធគំរូ" : "Sample Author" };
  const category = { Name: isKhmer ? "ជំនឿ" : "Faith" };
  const tag = { Name: isKhmer ? "សេចក្តីសង្ឃឹម" : "Hope" };
  const verse = isKhmer ? "ចូរទុកចិត្តលើព្រះអម្ចាស់។" : "Put your trust in the Lord.";
  const posts = ["01T22", "02T05", "02T22"].map((time, index) => ({
    id: index + 1,
    Title: titles[index],
    Slug: isKhmer && index === 2 ? "អត្ថបទគំរូ" : `fixture-${index + 1}`,
    documentId: "fixture-post-" + index,
    DatePublished: `2024-01-${time}:00:00.000Z`,
    publishedAt: `2024-01-${time}:00:00.000Z`,
    Devotional: index === 1
      ? [{ type: "paragraph", children: [{ type: "text", text: verse }] }]
      : `<p>${verse}</p>`,
    BiblePassage: isKhmer ? "ទំនុកតម្កើង ២៣" : "Psalm 23",
    BibleVerse: verse,
    YearlyBibleReading: isKhmer ? "លោកុប្បត្តិ ១" : "Genesis 1",
    FeaturedImage: index === 1 ? { url: "/uploads/fixture.svg" } : null,
    MP3Audio: index === 2 ? { url: "/uploads/fixture.mp3" } : null,
    authors: [author],
    categories: [category],
    tags: [tag],
  }));
  const resources = [{
    id: 10,
    documentId: "fixture-resource",
    Title: isKhmer ? "សៀវភៅណែនាំការអធិស្ឋាន" : "A Guide to Prayer",
    Slug: "fixture-guide",
    Description: isKhmer ? "<p>ការណែនាំសម្រាប់ការអធិស្ឋានប្រចាំថ្ងៃ។</p>" : "<p>A guide for a daily practice of prayer.</p>",
    EbookPDF: [{ url: "/uploads/fixture.pdf", name: "fixture.pdf", size: 14.5, mime: "application/pdf" }],
    publishedAt: "2024-01-01T22:00:00.000Z",
    authors: [author],
    categories: [category],
    tags: [tag],
  }];
  return { posts, resources };
}

export function createFixtureCms(locale = "en", mode = "empty", { allowPublish = false, token = fixtureToken } = {}) {
  const all = createContent(locale);
  let content = mode === "populated" ? all : { posts: [], resources: [] };
  let reads = 0;
  const fixtureImage = readFileSync(new URL("../public/resource-art.svg", import.meta.url));
  const fixturePixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

  const server = createServer((request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    const reply = (status, data) => {
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(JSON.stringify(data));
    };

    if (allowPublish && request.method === "POST" && url.pathname === "/__fixture/publish") {
      content = all;
      return reply(200, { published: true });
    }
    if (url.pathname === "/uploads/fixture.svg") {
      return response.writeHead(200, { "Content-Type": "image/svg+xml" }).end(fixtureImage);
    }
    if (url.pathname === "/uploads/fixture.png") {
      return response.writeHead(200, { "Content-Type": "image/png" }).end(fixturePixel);
    }
    if (url.pathname === "/uploads/fixture.mp3") {
      const audio = Buffer.from("fixture audio");
      if (request.headers.range === "bytes=0-3") {
        return response.writeHead(206, { "Content-Type": "audio/mpeg", "Content-Range": `bytes 0-3/${audio.length}`, "Content-Length": 4 }).end(audio.subarray(0, 4));
      }
      return response.writeHead(200, { "Content-Type": "audio/mpeg", "Content-Length": audio.length }).end(audio);
    }
    if (request.headers.authorization !== `Bearer ${token}`) return reply(401, { error: "Fixture token required" });

    reads++;
    const params = url.searchParams;
    const isSearch = url.pathname.endsWith("/content-search");
    if (!isSearch) {
      assert.deepEqual(params.getAll("status"), ["published"], "The published-only filter must be unique");
    }
    let data = url.pathname.startsWith("/api/resources") ? [...content.resources] : [...content.posts];

    const slug = params.get("filters[Slug][$eq]");
    if (slug) data = data.filter((item) => item.Slug === slug);
    for (const name of ["categories", "tags"]) {
      const filter = params.get(`filters[${name}][Name][$eq]`);
      if (filter) data = data.filter((item) => item[name].some((entry) => entry.Name === filter));
    }
    for (const [operator, match] of [
      ["$gte", (a, b) => a >= b],
      ["$lte", (a, b) => a <= b],
      ["$gt", (a, b) => a > b],
      ["$lt", (a, b) => a < b],
    ]) {
      const value = params.get(`filters[DatePublished][${operator}]`);
      if (value) data = data.filter((post) => match(Date.parse(post.DatePublished), Date.parse(value)));
    }

    const query = (params.get("search") || params.get("query"))?.normalize("NFC").replaceAll("\u200B", "").toLowerCase();
    if (query) {
      data = data.filter((item) => [item.Title, item.Description ?? item.Devotional].some(value =>
        (typeof value === "string" ? value : JSON.stringify(value)).normalize("NFC").replaceAll("\u200B", "").replace(/<[^>]+>/g, "").toLowerCase().includes(query)));
    }
    data.sort((a, b) => {
      const order = params.get("sort")?.endsWith("asc") ? 1 : -1;
      return order * (Date.parse(a.DatePublished ?? a.publishedAt) - Date.parse(b.DatePublished ?? b.publishedAt));
    });

    const page = Number(params.get(isSearch ? "page" : "pagination[page]") ?? 1);
    const pageSize = Number(params.get(isSearch ? "pageSize" : "pagination[pageSize]") ?? 25);
    const pagination = { page, pageSize, pageCount: Math.ceil(data.length / pageSize), total: data.length };
    const results = data.slice((page - 1) * pageSize, page * pageSize);
    return reply(200, { data: results, meta: { pagination } });
  });

  return {
    server,
    setContent(value) { content = value; },
    get reads() { return reads; },
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [, , locale = "en", mode = "empty", arg = "1342"] = process.argv;
  const port = Number(arg);
  assert.ok(["en", "km"].includes(locale) && ["empty", "populated"].includes(mode), "Usage: node scripts/fixture-cms.mjs [en|km] [empty|populated] [port]");
  assert.ok(Number.isInteger(port) && port >= 1340 && port <= 1349, "Use a port from 1340 to 1349");
  const { server } = createFixtureCms(locale, mode, { allowPublish: true });
  server.listen(port, "127.0.0.1", () => console.log(`Fixture CMS listening on 127.0.0.1:${port} (${locale}, ${mode})`));
}
