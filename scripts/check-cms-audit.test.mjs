import assert from "node:assert/strict"
import { execPath } from "node:process"
import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { delimiter, dirname, join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

const checker = fileURLToPath(new URL("./check-cms-audit.mjs", import.meta.url))
const baseline = JSON.parse(readFileSync(new URL("./cms-audit-baseline.json", import.meta.url), "utf8"))
const known = baseline.find(entry => entry.package === "react-router")

function check(t, { advisory, severity, paths }) {
  const bin = mkdtempSync(join(tmpdir(), "gtdd-audit-test-"))
  t.after(() => rmSync(bin, { recursive: true, force: true }))
  const report = {
    auditReportVersion: 2,
    vulnerabilities: {
      [known.package]: {
        via: [{ severity, url: "https://github.com/advisories/" + advisory }],
        nodes: paths,
      },
    },
  }
  writeFileSync(join(bin, "npm"),
    "#!/usr/bin/env node\nconsole.log(" + JSON.stringify(JSON.stringify(report)) + ")\nprocess.exitCode = 1\n", { mode: 0o700 })
  return spawnSync(execPath, [checker], {
    encoding: "utf8",
    env: { ...process.env, PATH: [bin, dirname(execPath), process.env.PATH].join(delimiter) },
  })
}

test("reviewed advisory at its reviewed location passes", t => {
  const result = check(t, known)
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /Recorded CMS exception/)
})

for (const severity of ["moderate", "high"]) {
  test(`new ${severity} advisory fails`, t => {
    const result = check(t, { ...known, severity, advisory: "GHSA-xxxx-xxxx-xxxx" })
    assert.equal(result.status, 1)
    assert.match(result.stderr, new RegExp(`Unexcepted ${severity} CMS advisory`))
  })
}

test("reviewed advisory at a new package location fails", t => {
  const path = "node_modules/example/node_modules/react-router"
  const result = check(t, { ...known, paths: [...known.paths, path] })
  assert.equal(result.status, 1)
  assert.ok(result.stderr.includes(path))
})

test("every baseline exception has the same reason in SECURITY.md", () => {
  const docs = readFileSync(new URL("../SECURITY.md", import.meta.url), "utf8")
  for (const entry of baseline) {
    assert.ok(docs.includes(`[${entry.advisory}](https://github.com/advisories/${entry.advisory}) (` +
      `\`${entry.package}\`, ${entry.severity}). ${entry.reason}`))
  }
})
