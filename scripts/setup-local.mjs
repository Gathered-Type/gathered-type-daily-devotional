import { execFileSync } from "node:child_process"
import { existsSync, readFileSync, writeFileSync } from "node:fs"

const [timezone = "UTC", locale = "en"] = process.argv.slice(2)
new Intl.DateTimeFormat("en", { timeZone: timezone })
const [readerLocale] = Intl.getCanonicalLocales(locale)

function port(name, fallback) {
  const value = Number(process.env[name] ?? fallback)
  if (!Number.isInteger(value) || value < 1 || value > 65535) throw new Error("Invalid port for " + name)
  return value
}

const readerPort = port("GTDD_READER_PORT", 3460)
const cmsPort = port("GTDD_CMS_PORT", 1340)
const databasePort = port("GTDD_POSTGRES_PORT", 5440)
const readerUrl = "http://127.0.0.1:" + readerPort
const cmsUrl = "http://127.0.0.1:" + cmsPort
const secret = () => execFileSync("openssl", ["rand", "-hex", "32"], { encoding: "utf8" }).trim()
const targets = [".env", "cms/.env", "web/.env.local"]
if (targets.some(path => existsSync(path)) || existsSync(".postgres-data")) {
  throw new Error("Local setup already exists. Reuse its environment files and database.")
}

function writeEnv(path, template, settings) {
  let env = template ? readFileSync(template, "utf8") : ""
  for (const [key, value] of Object.entries(settings)) {
    const line = new RegExp("^" + key + "=.*$", "m")
    env = line.test(env) ? env.replace(line, () => key + "=" + value) : env + key + "=" + value + "\n"
  }
  writeFileSync(path, env, { flag: "wx", mode: 0o600 })
}

const databasePassword = secret()
const refreshSecret = secret()
writeEnv(".env", null, {
  GTDD_POSTGRES_PORT: databasePort,
  GTDD_POSTGRES_PASSWORD: databasePassword,
})
writeEnv("cms/.env", "cms/.env.example", {
  DATABASE_URL: "postgresql://devotional:" + databasePassword + "@127.0.0.1:" + databasePort + "/devotional",
  APP_KEYS: [secret(), secret()].join(","),
  ADMIN_JWT_SECRET: secret(),
  API_TOKEN_SALT: secret(),
  TRANSFER_TOKEN_SALT: secret(),
  JWT_SECRET: secret(),
  ENCRYPTION_KEY: secret(),
  PORT: cmsPort,
  URL: cmsUrl,
  SITE_TIMEZONE: timezone,
  FRONTEND_URL: readerUrl,
  REVALIDATE_SECRET: refreshSecret,
})
writeEnv("web/.env.local", "web/.env.example", {
  NEXT_PUBLIC_SITE_LOCALE: readerLocale,
  NEXT_PUBLIC_SERVER_URL: readerUrl,
  STRAPI_API_URL: cmsUrl,
  SITE_TIMEZONE: timezone,
  REVALIDATE_SECRET: refreshSecret,
})
console.log("Reader " + readerUrl + " | CMS " + cmsUrl + "/admin | PostgreSQL 127.0.0.1:" + databasePort)
