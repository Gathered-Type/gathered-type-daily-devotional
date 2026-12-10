// Runs the two container images with the Compose bundle and proves that one
// reader image serves any site. Everything is synthetic and bound to loopback.
//
//   node scripts/test-images.mjs <cms-image> <reader-image>
//
// IMAGE_TEST_PROJECT names the Compose project and IMAGE_TEST_PORT the first of
// three loopback ports (CMS, first reader, second reader).
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { randomBytes } from "node:crypto"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const [cmsImage, readerImage] = process.argv.slice(2)
assert.ok(cmsImage && readerImage, "Usage: node scripts/test-images.mjs <cms-image> <reader-image>")
const project = process.env.IMAGE_TEST_PROJECT || "gtdd-image-test"
const port = Number(process.env.IMAGE_TEST_PORT || 46100)
const cms = `http://127.0.0.1:${port}`
const bundle = fileURLToPath(new URL("../deploy/compose/docker-compose.yml", import.meta.url))
const work = mkdtempSync(join(tmpdir(), "gtdd-image-test-"))
const secret = () => randomBytes(32).toString("hex")
const admin = { email: "admin@example.org", password: `Aa1${secret()}` }

// The same reader image runs twice. Nothing below is known when it is built.
const readers = [
  { origin: "https://one.example.org", locale: "en-GB", name: "Morning Light", analytics: "G-ONE0000001", url: `http://127.0.0.1:${port + 1}` },
  { origin: "https://two.example.org", locale: "km", name: "Evening Rest", analytics: "G-TWO0000002", url: `http://127.0.0.1:${port + 2}` },
]
const secondReader = `${project}-web-two`

const settings = {
  POSTGRES_PASSWORD: secret(),
  APP_KEYS: `${secret()},${secret()}`,
  ADMIN_JWT_SECRET: secret(),
  API_TOKEN_SALT: secret(),
  TRANSFER_TOKEN_SALT: secret(),
  JWT_SECRET: secret(),
  ENCRYPTION_KEY: secret(),
  REVALIDATE_SECRET: secret(),
  CMS_PUBLIC_URL: cms,
  CMS_PORT: port,
  READER_PORT: port + 1,
  SITE_TIMEZONE: "UTC",
  NEXT_PUBLIC_SERVER_URL: readers[0].origin,
  NEXT_PUBLIC_SITE_LOCALE: readers[0].locale,
  NEXT_PUBLIC_GA_ID: readers[0].analytics,
  SITE_NAME: readers[0].name,
}
const envFile = join(work, "settings.env")
const writeSettings = () => writeFileSync(envFile, Object.entries(settings).map(([key, value]) => `${key}=${value}\n`).join(""), { mode: 0o600 })
const override = join(work, "images.yml")
writeFileSync(override, `services:\n  cms:\n    image: ${JSON.stringify(cmsImage)}\n  web:\n    image: ${JSON.stringify(readerImage)}\n`)

const docker = (...args) => execFileSync("docker", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 })
const compose = (...args) => docker("compose", "-p", project, "--env-file", envFile, "-f", bundle, "-f", override, ...args)
const step = (text) => console.log(`\n${text}`)

async function get(base, path) {
  const response = await fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(30000) })
  return { status: response.status, type: response.headers.get("content-type") ?? "", text: await response.text() }
}

async function until(description, check, seconds = 120) {
  for (let elapsed = 0; elapsed < seconds; elapsed += 2) {
    try { if (await check()) return } catch {}
    await new Promise((resolve) => setTimeout(resolve, 2000))
  }
  assert.fail(`Timed out waiting for ${description}`)
}

async function publishContent() {
  const call = async (path, { token, body, form } = {}) => {
    const response = await fetch(cms + path, {
      method: body || form ? "POST" : "GET",
      body: form ?? (body && JSON.stringify(body)),
      headers: { ...(body && { "Content-Type": "application/json" }), ...(token && { Authorization: `Bearer ${token}` }) },
    })
    const text = await response.text()
    assert.ok(response.ok, `${path} answered ${response.status}: ${text.slice(0, 300)}`)
    return JSON.parse(text)
  }
  const { data: { token } } = await call("/admin/login", { body: admin })
  const form = new FormData()
  const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64")
  form.append("files", new Blob([pixel], { type: "image/png" }), "cover.png")
  const [image] = await call("/upload", { token, form })
  const publish = (model, body) => call(`/content-manager/collection-types/api::${model}.${model}/actions/publish`, { token, body })
  const tag = await publish("tag", { Name: "Hope", Slug: "hope" })
  const category = await publish("category", { Name: "Faith", slug: "faith" })
  const post = await publish("post", {
    Title: "A Lamp for the Path",
    Slug: "a-lamp-for-the-path",
    Devotional: "<p>Your word is a lamp to my feet.</p>",
    FeaturedImage: image.id,
    tags: { connect: [{ documentId: tag.data.documentId }] },
    categories: { connect: [{ documentId: category.data.documentId }] },
  })
  await publish("resource", { Title: "A Guide to Prayer", Slug: "a-guide-to-prayer", Description: "<p>A short guide.</p>" })
  return { day: post.data.DatePublished.slice(0, 10).replaceAll("-", "/"), image: image.url }
}

// Every page type must carry this reader's own settings and the CMS content,
// and nothing that belongs to the other reader.
async function verifyReader(reader, other, content) {
  const post = `/${content.day}/a-lamp-for-the-path`
  const pages = [
    ["/", "A Lamp for the Path"],
    [`/${content.day}`, "A Lamp for the Path"],
    [post, "Your word is a lamp to my feet."],
    ["/archive", "A Lamp for the Path"],
    ["/resources", "A Guide to Prayer"],
    ["/resources/a-guide-to-prayer", "A short guide."],
    ["/tags/Hope", "A Lamp for the Path"],
    ["/categories/Faith", "A Lamp for the Path"],
    ["/search?q=lamp", post],
    ["/about", reader.name],
  ]
  for (const [path, expected] of pages) {
    const page = await get(reader.url, path)
    assert.equal(page.status, 200, `${reader.origin}${path} answered ${page.status}`)
    for (const own of [expected, `<html lang="${reader.locale}"`, `property="og:url" content="${reader.origin}`, `property="og:site_name" content="${reader.name}"`, reader.analytics]) {
      assert.ok(page.text.includes(own), `${reader.origin}${path} must contain ${own}`)
    }
    for (const foreign of [other.origin, other.name, other.analytics, `<html lang="${other.locale}"`]) {
      assert.ok(!page.text.includes(foreign), `${reader.origin}${path} must not contain ${foreign}`)
    }
  }
  assert.ok((await get(reader.url, "/")).text.includes(`${cms}${content.image}`), "The uploaded image must use the public CMS address")

  const sitemap = await get(reader.url, "/sitemap.xml")
  assert.ok(sitemap.text.includes(`<loc>${reader.origin}${post}</loc>`) && sitemap.text.includes(`${reader.origin}/resources/a-guide-to-prayer`))
  assert.ok(!sitemap.text.includes(other.origin))
  assert.ok((await get(reader.url, "/robots.txt")).text.includes(`Sitemap: ${reader.origin}/sitemap.xml`))
  const manifest = JSON.parse((await get(reader.url, "/manifest.webmanifest")).text)
  assert.deepEqual([manifest.name, manifest.lang], [reader.name, reader.locale])
  const social = await get(reader.url, "/social-image")
  assert.ok(social.status === 200 && social.type.startsWith("image/png"), "The social image must be served")
  const missing = await get(reader.url, "/no-such-page")
  assert.ok(missing.status === 404 && missing.text.includes(`<html lang="${reader.locale}"`) && !missing.text.includes(other.name))
  console.log(`  ${reader.origin} (${reader.locale}, ${reader.name}): ${pages.length + 5} page types verified`)
}

let failed = true
try {
  writeSettings()
  step("Creating reader tokens and the first administrator before anything is reachable")
  const tokens = compose("run", "--rm", "-T", "cms", "npm", "run", "--silent", "tokens:reader")
  for (const key of ["STRAPI_API_KEY", "STRAPI_WRITE_API_KEY"]) {
    settings[key] = new RegExp(`^${key}=(\\S+)$`, "m").exec(tokens)?.[1]
    assert.ok(settings[key], `tokens:reader must print ${key}`)
  }
  writeSettings()
  compose("run", "--rm", "-T", "cms", "npm", "run", "--silent", "strapi", "--", "admin:create-user",
    "--firstname=Image", "--lastname=Test", `--email=${admin.email}`, `--password=${admin.password}`)

  step("Starting PostgreSQL, the CMS image and the reader image")
  compose("up", "-d", "--wait")
  assert.equal((await get(cms, "/_health")).status, 204)
  const panel = await get(cms, "/admin")
  assert.ok(panel.status === 200 && panel.text.includes('id="strapi"'), "The admin panel must be served")
  const registration = JSON.parse((await get(cms, "/admin/init")).text)
  assert.equal(registration.data.hasAdmin, true, "The CMS must not offer administrator registration")

  step("Publishing in the CMS and waiting for it to refresh the running reader")
  // The first reader remembers the empty CMS before anything is published. Only
  // the CMS's signed call to http://web:3460 can make the devotional appear.
  assert.ok(!(await get(readers[0].url, "/")).text.includes("A Lamp for the Path"))
  const content = await publishContent()
  await until("the CMS to refresh the reader", async () => (await get(readers[0].url, "/")).text.includes("A Lamp for the Path"))

  step("Starting the same reader image again with another site's settings")
  docker("run", "-d", "--name", secondReader, "--network", `${project}_default`, "-p", `127.0.0.1:${port + 2}:3460`,
    "-e", `NEXT_PUBLIC_SERVER_URL=${readers[1].origin}`, "-e", `NEXT_PUBLIC_SITE_LOCALE=${readers[1].locale}`,
    "-e", `NEXT_PUBLIC_GA_ID=${readers[1].analytics}`, "-e", `SITE_NAME=${readers[1].name}`,
    "-e", "STRAPI_API_URL=http://cms:1340", "-e", `STRAPI_MEDIA_URL=${cms}`, "-e", `STRAPI_API_KEY=${settings.STRAPI_API_KEY}`,
    readerImage)
  await until("the second reader to start", async () => (await get(readers[1].url, "/api/health")).status === 200)

  step("Checking that each reader shows the content with its own address, locale and name")
  // These are the second reader's first requests: nothing was rendered earlier.
  await verifyReader(readers[1], readers[0], content)
  await verifyReader(readers[0], readers[1], content)
  failed = false
  console.log("\nImage test passed.")
} finally {
  if (failed) {
    for (const logs of [() => compose("logs", "--no-color", "--tail", "60"), () => docker("logs", "--tail", "60", secondReader)]) {
      try { console.error(logs()) } catch {}
    }
  }
  try { docker("rm", "-f", secondReader) } catch {}
  try { compose("down", "--volumes", "--remove-orphans") } catch (error) { console.error(error.stderr || error.message) }
  rmSync(work, { recursive: true, force: true })
}
