import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

const [url, file] = process.argv.slice(2)
assert.ok(url && file, "Usage: node scripts/test-audio.mjs <reader-audio-url> <original-file>")
const original = readFileSync(file)
const length = original.length
assert.ok(length >= 8, "Use an audio file of at least eight bytes")

for (const [range, status, start, end] of [
  [undefined, 200, 0, length - 1],
  ["bytes=0-3", 206, 0, 3],
  ["bytes=-4", 206, length - 4, length - 1],
  [`bytes=-${length + 10}`, 206, 0, length - 1],
  [`bytes=${length - 4}-`, 206, length - 4, length - 1],
  [`bytes=${length - 4}-${length + 100}`, 206, length - 4, length - 1],
  [`bytes=${length}-`, 416],
  ["bytes=-0", 416],
  ["bytes=4-2", 416],
  ["bytes=0-1,4-5", 200, 0, length - 1],
]) {
  const response = await fetch(url, {
    headers: range ? { Range: range } : undefined,
    signal: AbortSignal.timeout(5000),
  })
  const { headers } = response
  const body = Buffer.from(await response.arrayBuffer())
  const sentRange = status === 416 ? `bytes */${length}`
    : status === 206 ? `bytes ${start}-${end}/${length}` : null
  const sentLength = headers.get("content-length")
  const expectedLength = status === 416 ? "0" : String(end - start + 1)
  assert.equal(response.status, status, range)
  assert.equal(headers.get("accept-ranges"), "bytes", range)
  assert.equal(headers.get("content-range"), sentRange, range)
  // Next.js can stream the response with chunked framing instead of a Content-Length.
  if (sentLength !== null) assert.equal(sentLength, expectedLength, range)
  assert.equal(headers.get("cache-control"), "private, no-store", range)
  if (status !== 416) assert.match(headers.get("content-type"), /^audio\//)
  assert.deepEqual(body, status === 416 ? Buffer.alloc(0) : original.subarray(start, end + 1), range)
  console.log(JSON.stringify({
    range: range ?? null, status, contentRange: sentRange, contentLength: sentLength, bytes: body.length,
    transferEncoding: headers.get("transfer-encoding"),
    acceptRanges: headers.get("accept-ranges"), contentType: headers.get("content-type"),
    cacheControl: headers.get("cache-control"),
  }))
}
