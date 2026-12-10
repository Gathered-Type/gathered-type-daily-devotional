# Gathered Type Daily Devotional web

This Next.js app reads published devotionals and resources from the companion Strapi 5 CMS. Each devotional has a dated permalink. The reader also includes a calendar, archive, search, and a resource library.

## Run locally

For a fresh install, follow the [setup guide](../docs/daily-devotional-setup.md). Use Node.js 24 (22.12 or later) and pnpm 10.32.1. Copy [the environment template](.env.example) to `.env.local` and set the CMS URL and a read-only token when the CMS is ready. The reader can start and build with an empty or offline CMS.

```sh
pnpm install --frozen-lockfile
pnpm dev --hostname 127.0.0.1 --port 3460
```

## Configure the reader

| Variable | Purpose and default |
| --- | --- |
| `NEXT_PUBLIC_SITE_LOCALE` | Reader language and regional formats. Defaults to `en`. |
| `NEXT_PUBLIC_CONTENT_LOCALE` | Language and direction of CMS text. Defaults to the reader locale. |
| `NEXT_PUBLIC_SERVER_URL` | Public web origin, such as `https://devotional.example`. Set it to publish canonical URLs, social image URLs and sitemap entries. |
| `SITE_NAME` | Publication name. Defaults to Daily Devotional in English and its equivalent in Khmer. |
| `SITE_DESCRIPTION` | Publication description used in About, the footer and metadata. Defaults to localized copy. |
| `SITE_LOGO` | Local public path or HTTP(S) URL. Defaults to `/logo.svg`. |
| `SITE_FACEBOOK_URL`, `SITE_INSTAGRAM_URL`, `SITE_YOUTUBE_URL` | Optional footer links. |
| `SITE_TIMEZONE` | IANA publication timezone. Defaults to `UTC`. Set the same value on the CMS. |
| `STRAPI_API_URL` | Strapi base URL. Blank serves the reader’s empty states. |
| `STRAPI_API_KEY` | Server-only Strapi read token. Search requires this token. Blank uses the CMS’s public read permissions for other reads. |
| `STRAPI_WRITE_API_KEY` | Server-only token for incrementing devotional views, audio plays, and resource downloads. Blank disables counting. |
| `READER_COUNTERS_ENABLED` | Set to `false` to disable counting while keeping the token configured. Defaults to `true`. |
| `READER_CLIENT_IP_HEADER` | Trusted proxy header carrying one client IP. Blank puts all requests in a shared limit. |
| `STRAPI_MEDIA_URL` | Public base URL to resolve relative media paths when the CMS API uses an internal address. Defaults to `STRAPI_API_URL`. |
| `STRAPI_AUDIO_BUCKET_URL` | HTTPS base URL for devotional audio in object storage. Set it to the CMS’s `S3_PUBLIC_URL`, including any path prefix. The bucket must provide file length on HEAD and support byte ranges. |
| `SITE_IMAGE_ORIGINS` | Optional comma-separated HTTP(S) origins for CMS images. The API and media origins are already allowed. |
| `REVALIDATE_SECRET` | Optional signing secret shared with the CMS for publication refresh. |
| `NEXT_TELEMETRY_DISABLED` | Set to `1` for the Next.js CLI. The environment template sets it. |
| `NEXT_PUBLIC_GA_ID` | Optional GA4 measurement ID. Blank disables analytics. |

Every setting is read when the server starts, so one build serves any site. Restart after changing a setting. A build needs no settings and no reachable CMS, and nothing from the build machine reaches a page.

The Docker build is `docker build -t gtdd-web-local .`. The image listens on port 3460 and its liveness check uses `/api/health`. Each release publishes the same image as `ghcr.io/gathered-type/gathered-type-daily-devotional-web`. The [Compose bundle](../deploy/compose/README.md) runs it with the CMS and PostgreSQL.

English and Khmer reader catalogs ship in [`lib/i18n`](lib/i18n). Regional tags such as `en-GB` and `km-KH` use the matching base-language catalog and regional date and number formats. Unknown catalogs fall back to English. To add a catalog, copy `en.ts`, preserve its keys and numbered placeholders, and register it in `index.ts`. Each installation has one reader locale. Editors write the publication’s content in Strapi.

To use Gathered Type Insights, have it read the same GA4 property using its service-account setup. The reader needs only the measurement ID. See [the Insights setup guide](https://github.com/Gathered-Type/gathered-type-insights#google-analytics-4-and-search-console).

## Check and build

```sh
pnpm lint
pnpm typecheck
pnpm typecheck:tsc
pnpm test:build
pnpm test:content
pnpm test:publishing
pnpm build
pnpm start --hostname 127.0.0.1 --port 3460
```

`test:publishing` builds and runs the app with a synthetic CMS on loopback ports 3460 (reader) and 1342 (fixture CMS). It replaces the local `.next` build. For manual checks, start `node scripts/fixture-cms.mjs en populated` or change the arguments to `km` and `empty` as needed. Use `STRAPI_API_URL=http://127.0.0.1:1342` and `STRAPI_API_KEY=synthetic-build-only` for this fixture.

## Reader content and traffic

The reader treats CMS rich text as untrusted. It keeps headings, emphasis, lists, links, approved-origin images and captions, quotes, code, and tables. It strips inline CSS and active markup. Third-party embeds are disabled. Use links for external media. The reader streams devotional audio from the CMS `/uploads/` directory or the configured audio bucket with CMS CORS closed. Each audio request checks publication and sends `Cache-Control: private, no-store`. It supports one byte range and serves the full file for multi-range requests. To check a published local upload, run `node scripts/test-audio.mjs <reader-audio-url> <original-file>`.

Search uses the newest 50,000 CMS row IDs per content type, returns up to 500 matches, and has a database deadline. Search and counters have per-visitor and global in-memory rate limits. Counters are approximate. The reader deduplicates each action on an item for one minute and stores no visitor identifiers on disk. Readers sharing an IP share limits.

Behind a reverse proxy, configure `READER_CLIENT_IP_HEADER` to name a header the proxy overwrites with the client IP, and block direct access to Next.js. Without it, requests share one visitor limit. With several reader instances, enforce shared rate limits at the proxy and use shared counter deduplication or disable counters.

## Refresh after publishing

Generate a shared secret with `openssl rand -hex 32` and set it as `REVALIDATE_SECRET` on both apps. On the CMS, point `FRONTEND_URL` at the web origin. On content changes the CMS posts a `devotional.content.changed` event to `/api/revalidate` with `X-Devotional-Timestamp` and `X-Devotional-Signature`. The signature is `sha256=` followed by the hex HMAC-SHA256 of the timestamp, a literal period, and the raw request body. The web app accepts timestamps within five minutes of its own clock and acknowledges recent duplicate revisions without invalidating again in the same process.

The reader renders each page when it is requested and caches the CMS responses behind it. A valid event invalidates the `devotional-published-content` tag, so the next request reads fresh content, including for dates that were empty. Cached responses also expire on their own when webhook delivery is unavailable. Pages are sent with `Cache-Control: private, no-cache, no-store`. If you put a CDN in front of the app, follow those headers.

See [third-party notices](licenses/README.md) for the bundled font and adapted UI primitives. The default artwork is original to this project.
