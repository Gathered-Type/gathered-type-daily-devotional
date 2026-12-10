# Set up Gathered Type Daily Devotional

| App | Fresh checkout | Setup guide |
| --- | --- | --- |
| Blog | [Gathered-Type/gathered-type-blog](https://github.com/Gathered-Type/gathered-type-blog) | `docs/blog-setup.md` |
| Daily Devotional | [Gathered-Type/gathered-type-daily-devotional](https://github.com/Gathered-Type/gathered-type-daily-devotional) | This guide |
| Shop | [Gathered-Type/gathered-type-shop](https://github.com/Gathered-Type/gathered-type-shop) | README in Shop |
| Marketing | [Gathered-Type/gathered-type-marketing](https://github.com/Gathered-Type/gathered-type-marketing) | README in Marketing |
| Insights | [Gathered-Type/gathered-type-insights](https://github.com/Gathered-Type/gathered-type-insights) | README in Insights |
| Video Studio | [Gathered-Type/gathered-type-video-studio](https://github.com/Gathered-Type/gathered-type-video-studio) | README in Video Studio |

## Give your coding agent this prompt

> Follow docs/daily-devotional-setup.md to start a fresh local Gathered Type Daily Devotional. Ask me for our publication's time zone and reader language. Use an empty local PostgreSQL database, filesystem media and fresh local secrets. Start the Next.js reader site and Strapi CMS. Verify that the reader homepage and the Strapi admin open, then give me both addresses and how to stop them. Let me create my administrator account and publish my own content.

## Start locally

Use Node.js 24 (22.12 or later), pnpm 10.32.1, npm, Docker Compose v2 or later, and OpenSSL. From the repository root, replace `UTC` and `en` with your choices, such as `Asia/Phnom_Penh` and `km`.

```sh
node scripts/setup-local.mjs UTC en
docker compose up -d --wait postgres
(cd cms && npm ci --no-audit && npm run tokens:reader -- --write-env ../web/.env.local)
(cd web && pnpm install --frozen-lockfile)
```

Start the CMS and reader in two terminals from the repository root.

```sh
# CMS terminal
cd cms && npm run dev

# Reader terminal
cd web && NEXT_TELEMETRY_DISABLED=1 pnpm dev --hostname 127.0.0.1 --port "${GTDD_READER_PORT:-3460}"
```

Open [the reader](http://127.0.0.1:3460/) and [Strapi admin](http://127.0.0.1:1340/admin). To stop, press Ctrl+C in each app terminal and run `docker compose stop postgres` from the repository root. To restart, start PostgreSQL and rerun the two app commands. The database stays in `.postgres-data/` and uploads in `cms/public/uploads/`.

Defaults are 3460 (reader), 1340 (CMS), and 5440 (PostgreSQL). Export `GTDD_READER_PORT`, `GTDD_CMS_PORT`, or `GTDD_POSTGRES_PORT` before setup if needed. Export the same reader and CMS port settings in the terminals where you start and verify the apps. Use your selected ports in the browser.

## Add your identity and content

1. Set `SITE_NAME`, `SITE_DESCRIPTION`, and `SITE_LOGO` in `web/.env.local` and restart the reader. A logo file can live in `web/public/`.
2. Open Strapi admin and create your administrator. In **Content Manager**, create and publish your authors, tags, and categories. Create a **Post** with a title, slug, devotional text, and featured image. Add Scripture, audio, and any related entries.
3. Publish now or use **Publisher** to schedule in your publication's time zone. Set **DatePublished** to give a manually published post a specific reader date. In **Resources**, publish an entry with its downloadable files.

See [localization](localization.md) for reader language and editorial dates.

## Verify the install

```sh
node --input-type=module <<'NODE'
const reader = process.env.GTDD_READER_PORT || 3460
const cms = process.env.GTDD_CMS_PORT || 1340
for (const [port, path, expected] of [
  [reader, '/api/health', 200], [reader, '/', 200], [cms, '/_health', 204], [cms, '/admin', 200],
]) {
  const response = await fetch(`http://127.0.0.1:${port}${path}`)
  console.log(response.status, response.url)
  if (response.status !== expected) process.exitCode = 1
  await response.body?.cancel()
}
NODE
```

The health URLs check liveness. The homepage starts empty. After publishing, open the devotional and its dated link. Check the archive and search. The CMS sends a signed reader refresh on its next minute tick.

## Host it yourself

### From published images

The quick way is the [Docker Compose bundle](../deploy/compose/README.md). It runs PostgreSQL and published images of the CMS and the reader on one server, with nothing to build. Its guide covers the first start, the first administrator, reader tokens, upgrades and backups. The same images serve every installation because both apps read their settings when they start.

### Built from source

Stop both development servers and leave PostgreSQL running. Build and start the CMS first, then the reader in a second terminal.

```sh
# CMS terminal
cd cms && NODE_ENV=production npm run build && NODE_ENV=production npm start

# Reader terminal
cd web && export NEXT_TELEMETRY_DISABLED=1
pnpm build && pnpm start --hostname 127.0.0.1 --port "${GTDD_READER_PORT:-3460}"
```

Run the same verification commands. Create the first Strapi administrator on a private connection before exposing the CMS. On an empty database, the first visitor can register as administrator. Keep PostgreSQL, the CMS API, and the admin private where possible. Expose only the media URLs readers need. Use persistent storage for uploads and HTTPS at the reverse proxy. Enable `TRUST_PROXY` on the CMS only behind a trusted proxy that sets forwarded headers. Set the public CMS `URL` and reader `NEXT_PUBLIC_SERVER_URL` before starting. Both apps read their settings at start-up, so a changed setting needs a restart and no rebuild. The one exception is `STRAPI_ADMIN_CKEDITOR_LICENSE_KEY`, which is fixed when the admin is built. Set `STRAPI_API_URL` to the CMS connection address and `STRAPI_MEDIA_URL` to its public upload origin if they differ. Point CMS `FRONTEND_URL` at the reader's HTTPS origin, or at its service name such as `http://web:3460` when both run in one private container network, and share a fresh `REVALIDATE_SECRET`. Run one CMS instance for scheduling and refresh. Back up the database and uploads. To move an existing pre-19 local database, dump it with the old PostgreSQL server, move its data directory aside, then restore into a fresh PostgreSQL 19 cluster.

Use the [CMS](../cms/README.md) and [reader](../web/README.md) environment references for hosting. Both apps have a Dockerfile for a local build. The published CMS image and a default local build use GPL-2.0-or-later CKEditor 5 in the admin. See [third-party notices](../THIRD_PARTY_NOTICES.md).

## Optional integrations

- **S3-compatible media** uses the `S3_*` settings in the [CMS template](../cms/.env.example). Allow its public image origin with `SITE_IMAGE_ORIGINS` and set `STRAPI_AUDIO_BUCKET_URL` to the full `S3_PUBLIC_URL` in the reader.
- **Google Analytics** uses `NEXT_PUBLIC_GA_ID` in the [reader template](../web/.env.example). Gathered Type Insights can read the same GA4 property.

## Database backups

A Strapi Super Admin can open **Settings → Database backups** to choose Off, Daily, Weekly, or Monthly and keep 1–365 backups. The defaults are Monthly and 12 backups. The page shows the last success and its size, the last failure, the next due time, and recent runs. **Back up now** starts a run immediately, including when the schedule is Off. The CMS checks the schedule hourly. Monthly means one UTC calendar month, clamped to the last day when needed. A failed scheduled run waits at least six hours before retrying.

1. Create a private bucket dedicated to database backups. For R2, leave public access disabled and create an [Object Read & Write token scoped to that bucket](https://developers.cloudflare.com/r2/api/tokens/). The application needs to upload, verify, list, and remove expired objects. Consider [R2 bucket lock rules](https://developers.cloudflare.com/r2/buckets/bucket-locks/) to prevent a compromised app from deleting protected backups. Set the lock duration with your retention policy in mind. A protected object that cannot be removed produces a retention warning. Set a bucket lifecycle rule to abort incomplete multipart uploads so that abandoned parts are removed after a crash.
2. Set these variables on the CMS server. Use credentials dedicated to the backup bucket.

   | Variable | Value |
   | --- | --- |
   | `BACKUP_S3_ENDPOINT` | S3-compatible HTTPS endpoint, such as the account's R2 S3 endpoint |
   | `BACKUP_S3_BUCKET` | Private backup bucket |
   | `BACKUP_S3_ACCESS_KEY_ID` | Access key ID for the scoped token |
   | `BACKUP_S3_SECRET_ACCESS_KEY` | Secret access key for the scoped token |
   | `BACKUP_S3_REGION` | Optional. Defaults to `auto` |
   | `BACKUP_S3_PREFIX` | Optional. Defaults to `daily-devotional`. Use a distinct prefix per installation, with no leading or trailing slash |

   Backups stay inactive until all four required values are set. The runtime image includes PostgreSQL 19 client tools. Set Docker build argument `PG_CLIENT_VERSION` to a matching or newer major if the server version changes. When running outside Docker, install `pg_dump` on the CMS server and make it available on `PATH`. The CMS uses its existing PostgreSQL connection. Only the schedule and run history live in Strapi's existing plugin store. Setup needs no database schema migration.

3. Open the Settings page and run **Back up now**. Check that the result reports a size and that the private bucket contains the corresponding `.dump` object. A successful dump captures PostgreSQL data and schema, including media references. Keep a separate backup of the actual uploaded files and retain the CMS secrets required to use the restored data.

### Restore to a fresh database

1. Pick a successful backup and download its `.dump` file using the private bucket console or a scoped S3 client. Keep the file private. Install a version of `pg_restore` at least as new as the client that wrote the dump.
2. Provision an empty PostgreSQL database named `cms_restore` on an isolated server and give the restore role permission to create tables in it. Install any extensions the original database used on the target server. Connect to that isolated target and check the archive, then restore it. Replace the example host and role. Enter the password when prompted or use a protected PostgreSQL password file.

   ```sh
   pg_restore --list ./backup.dump
   pg_restore --host 127.0.0.1 --username cms_restore_owner --dbname cms_restore \
     --no-owner --no-privileges --single-transaction --exit-on-error ./backup.dump
   ```

3. Start an isolated CMS against the restored database with separate media storage and the correct application secrets. Leave the backup storage variables unset on this instance. Check that you can sign in and that representative content, dates, and media references are intact before directing traffic at any restored service.
