# Gathered Type Daily Devotional CMS

A Strapi 5 CMS for devotionals, resources, authors, categories, and tags. It
starts with an empty PostgreSQL database. Local setup uses PostgreSQL 19. The rich-text editor stores HTML.

## Editing rich text

Posts and resources use [Jodit](https://github.com/xdan/jodit) with Strapi’s Media Library.
Use the image button to upload or select a picture or attach a file. Set the
alternative text and caption in the library before inserting a picture.
The reader controls which formatting appears on the published page.

For an existing installation, back up PostgreSQL and uploads, install the locked
dependencies and rebuild the admin with the matching server code. Keep the
existing HTML in `Devotional` and `Description`. No content conversion or editor
license key is needed. Reload the admin after deployment. Before publishing,
check a draft with headings, lists, a table, an image caption and a download
link. Save it, reopen it and compare the reader display with the original.

[Jodit’s MIT notice](public/licenses/jodit.txt) ships with the CMS.

## Run locally

Follow the [setup guide](../docs/daily-devotional-setup.md) to start both apps
with Node.js 24 (22.12 or later) and local PostgreSQL. Run `npm ci --no-audit` and `npm run dev` from this
directory. Open <http://127.0.0.1:1340/admin> to create the first administrator.

For a built deployment run `NODE_ENV=production npm run build` followed by
`NODE_ENV=production npm start`. The Docker
build is `docker build -t gtdd-cms-local .`. Its liveness check uses `/_health`.

Create the database with the CMS role as owner. For managed PostgreSQL,
ask the database administrator to enable `pg_trgm` if the CMS role cannot
create the extension. Search still works without the trigram indexes.

## Connect the reader

Run this once against the same database and with the same settings used by the
CMS. It works before the first administrator registers. Stop other CMS
processes while provisioning.

```sh
npm run tokens:reader -- --write-env ../web/.env.local
```

This writes `STRAPI_API_KEY` and `STRAPI_WRITE_API_KEY` to the reader's
environment file. Set `STRAPI_API_URL` there to the CMS base URL, such as
`http://127.0.0.1:1340`.

The reader token can list and fetch published posts, resources, authors,
categories, and tags, and search published posts and resources. When upgrading
and deploying the reader and CMS together, reissue the reader token for the
current search permissions. The counter token can only increment published
`Views`, `AudioPlays`, and
`DownloadCount` through the dedicated counter routes. The reader records
a visible dated devotional, a player's first playback, and a resource download
click. These are approximate counts. PostgreSQL stores only the aggregate totals.
Both are custom Strapi tokens and have no expiry. Each run issues a new pair.
Revoke superseded tokens under **Settings → API Tokens** after switching the reader.

## Environment

| Variable | Setting |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string. Required. |
| `APP_KEYS` | Comma-separated session signing keys. Required. |
| `ADMIN_JWT_SECRET`, `API_TOKEN_SALT`, `TRANSFER_TOKEN_SALT`, `JWT_SECRET`, `ENCRYPTION_KEY` | Independent random secrets. Keep them stable across restarts. |
| `HOST`, `PORT` | Bind address and port. Defaults to `127.0.0.1:1340`. Docker defaults to `0.0.0.0`. |
| `URL` | Public CMS base URL. Set this behind a proxy. |
| `NODE_ENV` | Strapi runtime mode. The Docker image sets `production`. |
| `TRUST_PROXY` | Set to `true` with a trusted reverse proxy that sets forwarded headers. Defaults to `false`. |
| `CORS_ALLOWED_ORIGINS` | Comma-separated HTTP(S) origins. Blank blocks cross-origin browser requests. Credentialed CORS is disabled. |
| `WEBHOOKS_POPULATE_RELATIONS` | Populate relations in Strapi's built-in webhooks. Defaults to `false`. |
| `STRAPI_TELEMETRY_DISABLED` | Set to `true` to disable Strapi telemetry. The template and image set it. Set `NEXT_TELEMETRY_DISABLED=1` for the reader. |
| `SITE_TIMEZONE` | IANA timezone for the publication picker and daily refresh. Defaults to `UTC`. |
| `FRONTEND_URL`, `REVALIDATE_SECRET` | Reader origin and shared HMAC secret. Both are needed to enable refresh. The secret must contain at least 32 bytes. |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET`, `S3_PUBLIC_URL` | Set all four for object storage. The public media base URL uses HTTPS. |
| `S3_ENDPOINT`, `S3_REGION`, `S3_FORCE_PATH_STYLE` | Optional S3 overrides. Set the endpoint for R2. Defaults are region `auto` and path style with a custom endpoint, region `us-east-1` and virtual-host style otherwise. |

## Storage and publishing

Local uploads live in `public/uploads/`. Uploaded files are public by URL, including files attached only to drafts. Upload only media ready for public access. The CMS accepts raster images, audio, and PDFs, up to 50 MiB per upload request. Uploads and replacements use the suffix for the file type detected from its bytes. Replacing a file with a different type can change its public URL. Reader account registration is disabled at CMS startup. For a Docker deployment, mount a
persistent writable volume at `/opt/app/public/uploads`. For R2 or another
S3-compatible provider, configure public delivery at `S3_PUBLIC_URL` and
give the CMS credentials access to its bucket. The provider omits object ACLs.

Use the Publisher panel to choose a date and time in `SITE_TIMEZONE`.
Publication stores the selected instant in `DatePublished`. For manual
publication, set `DatePublished` in the entry to control its reader date.
Run a single CMS instance for the scheduler and cache outbox.

The signed refresh sends `devotional.content.changed` to
`FRONTEND_URL/api/revalidate` and warms the homepage after acknowledgement.
The CMS retries pending delivery every minute and refreshes at 07:00 site
time. Use an HTTPS origin or a loopback HTTP origin.
With either refresh setting absent, startup logs that refresh is disabled.

Run `npm test` for unit tests. Set `DATABASE_URL` to a disposable local PostgreSQL database named `devotional_publication_test` for `npm run test:publishing`.
