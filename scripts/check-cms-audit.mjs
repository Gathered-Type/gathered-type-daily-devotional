import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"

const baseline = JSON.parse(readFileSync(new URL("./cms-audit-baseline.json", import.meta.url), "utf8"))
const key = (id, name, path) => JSON.stringify([id, name, path])
const exceptions = new Map(baseline.flatMap(({ advisory, package: name, paths, severity }) =>
  paths.map(path => [key(advisory, name, path), severity]),
))

const audit = spawnSync("npm", ["audit", "--audit-level=info", "--json"], { encoding: "utf8" })
if (audit.error) throw audit.error
if (audit.stderr) process.stderr.write(audit.stderr)
const report = JSON.parse(audit.stdout)
if (![0, 1].includes(audit.status) || report.error || report.auditReportVersion !== 2 ||
    !report.vulnerabilities || typeof report.vulnerabilities !== "object" || Array.isArray(report.vulnerabilities)) {
  throw new Error("npm audit did not return a vulnerability report")
}

let advisories = 0
for (const [name, vulnerability] of Object.entries(report.vulnerabilities)) {
  for (const advisory of vulnerability.via) {
    // Dependent packages point to separate object entries for the same advisories.
    if (typeof advisory === "string") continue
    advisories++
    const id = advisory.url?.match(/^https:\/\/github\.com\/advisories\/(GHSA-[\w-]+)$/)?.[1]
    if (!vulnerability.nodes?.length) throw new Error(`Missing npm audit package locations for ${name}`)
    for (const path of vulnerability.nodes) {
      if (id && exceptions.get(key(id, name, path)) === advisory.severity) {
        console.log(`Recorded CMS exception ${id} in ${path}`)
      } else {
        console.error(`Unexcepted ${advisory.severity} CMS advisory in ${path}: ${advisory.url || advisory.title}`)
        process.exitCode = 1
      }
    }
  }
}
if (audit.status === 1 && advisories === 0) throw new Error("npm audit failed without reporting any advisory")
