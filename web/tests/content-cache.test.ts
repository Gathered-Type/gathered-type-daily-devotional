import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import { spawnSync } from "node:child_process"
import test from "node:test"
import { handleRevalidation } from "../lib/revalidation.ts"
import { publicationDay, publicationDayBounds } from "../lib/publication-date.ts"
import { parseISO, format } from "date-fns"

const secret = "synthetic-test-secret-at-least-32-bytes"
const now = 1793138400
const payload = JSON.stringify({ event: "devotional.content.changed", revision: "test-publication" })
function request(body = payload, timestamp = String(now), signingSecret = secret) {
  const signature = createHmac("sha256", signingSecret).update(timestamp + ".").update(body).digest("hex")
  return new Request("https://devotional.example/api/revalidate", { method: "POST", body, headers: { "X-Devotional-Timestamp": timestamp, "X-Devotional-Signature": "sha256=" + signature } })
}

test("only authenticated, recent publication notifications invalidate caches", async () => {
  let calls = 0
  const options = { secret, nowSeconds: now, invalidate: () => { calls++ } }
  assert.equal((await handleRevalidation(request(), options)).status, 200)
  assert.equal(calls, 1)
  const replay = await handleRevalidation(request(), options)
  assert.equal(replay.status, 200)
  assert.deepEqual(await replay.json(), { revalidated: true, duplicate: true })
  for (const bad of [request(payload, String(now - 301)), request(payload, String(now + 301)), request(payload, String(now), "incorrect-secret"), new Request("https://devotional.example/api/revalidate", { method: "POST", body: payload })]) {
    assert.equal((await handleRevalidation(bad, options)).status, 401)
  }
  assert.equal(calls, 1)
})

test("rejects tampering, malformed JSON, unsupported events and oversized bodies", async () => {
  let calls = 0
  const options = { secret, nowSeconds: now, invalidate: () => { calls++ } }
  const signed = request()
  assert.equal((await handleRevalidation(new Request(signed.url, { method: "POST", headers: signed.headers, body: payload + " " }), options)).status, 401)
  assert.equal((await handleRevalidation(request("not json"), options)).status, 400)
  assert.equal((await handleRevalidation(request('{"event":"arbitrary.path"}'), options)).status, 400)
  assert.equal((await handleRevalidation(request("x".repeat(4097)), options)).status, 413)
  assert.equal(calls, 0)
})

test("misconfiguration and invalidation failure are retryable and never cached", async () => {
  const missing = await handleRevalidation(request(), { invalidate: () => assert.fail("Must not invalidate") })
  assert.equal(missing.status, 503)
  assert.equal(missing.headers.get("cache-control"), "no-store")
  const retryPayload = payload.replace("test-publication", "retry-publication")
  const failed = await handleRevalidation(request(retryPayload), { secret, nowSeconds: now, invalidate: () => { throw new Error("synthetic failure") } })
  assert.equal(failed.status, 503)
  const retry = await handleRevalidation(request(retryPayload), { secret, nowSeconds: now, invalidate: () => {} })
  assert.deepEqual(await retry.json(), { revalidated: true })
})

test("Publication and midnight rollover, and calendar links are independent of server/visitor timezone", () => {
  const previous = process.env.TZ
  try {
    for (const tz of ["UTC", "Asia/Bangkok", "America/Los_Angeles"]) {
      process.env.TZ = tz
      assert.equal(publicationDay("2026-10-27T22:00:00.000Z", "Asia/Bangkok"), "2026-10-28")
      assert.equal(publicationDay("2026-10-27T16:59:59.999Z", "Asia/Bangkok"), "2026-10-27")
      assert.equal(publicationDay("2026-10-27T17:00:00.000Z", "Asia/Bangkok"), "2026-10-28")
      // This used to get shifted twice, making an evening devotional tomorrow's.
      assert.equal(publicationDay("2026-10-27T13:00:00.000Z", "Asia/Bangkok"), "2026-10-27")
      assert.equal(format(parseISO("2026-10-28"), "yyyy/MM/dd"), "2026/10/28")
    }
  } finally {
    if (previous === undefined) delete process.env.TZ
    else process.env.TZ = previous
  }
})

test("publication-day bounds reflect daylight saving and support UTC", () => {
  assert.equal(publicationDay("2026-10-27T22:00:00.000Z", "UTC"), "2026-10-27")
  assert.deepEqual(publicationDayBounds("2026-03-08", "America/New_York"), {
    startUTC: "2026-03-08T05:00:00.000Z",
    nextUTC: "2026-03-09T04:00:00.000Z",
  })
})

test("Khmer calendar labels do not depend on browser ICU month or weekday data", () => {
  const code = `
    import assert from "node:assert/strict"
    const DateTimeFormat = Intl.DateTimeFormat
    Intl.DateTimeFormat = class extends DateTimeFormat {
      constructor(_locale, options) { super("en", options) }
    }
    const { formatCalendarDate, dateToUrlPath } = await import("./lib/date-utils.ts")
    assert.equal(formatCalendarDate("2024-01-03"), "៣ មករា ២០២៤")
    assert.equal(formatCalendarDate("2024-01-03", "month"), "មករា ២០២៤")
    assert.equal(formatCalendarDate("2024-01-03", "weekday"), "ពុធ")
    assert.equal(dateToUrlPath("2024-01-03"), "/2024/01/03")
  `
  const result = spawnSync(process.execPath, ["--experimental-strip-types", "--input-type=module", "-e", code], {
    cwd: new URL("..", import.meta.url),
    env: { ...process.env, NEXT_PUBLIC_SITE_LOCALE: "km-KH" },
    encoding: "utf8",
  })
  assert.equal(result.status, 0, result.stderr)
})
