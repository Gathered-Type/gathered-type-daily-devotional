// Checks that the CMS, the reader and the Compose bundle agree on one version.
// With RELEASE_TAG set, the tag must be v<that version>.
import assert from "node:assert/strict"
import { appendFileSync, readFileSync } from "node:fs"

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")
const version = JSON.parse(read("cms/package.json")).version
assert.match(version, /^\d+\.\d+\.\d+$/, "cms/package.json needs a plain x.y.z version")
assert.equal(JSON.parse(read("web/package.json")).version, version, "web/package.json and cms/package.json must have the same version")

assert.equal(/^DEVOTIONAL_TAG=(\S+)$/m.exec(read("deploy/compose/.env.example"))?.[1], version, "deploy/compose/.env.example pins another version")
const pins = [...read("deploy/compose/docker-compose.yml").matchAll(/\$\{DEVOTIONAL_TAG:-([^}]+)\}/g)]
assert.equal(pins.length, 2, "deploy/compose/docker-compose.yml must pin the CMS and the reader image")
for (const [, pin] of pins) assert.equal(pin, version, "deploy/compose/docker-compose.yml pins another version")

const tag = process.env.RELEASE_TAG
if (tag !== undefined) assert.equal(tag, `v${version}`, "The tag must match the version in cms/package.json and web/package.json")
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\n`)
console.log(`Version ${version} is consistent${tag ? ` with tag ${tag}` : ""}.`)
