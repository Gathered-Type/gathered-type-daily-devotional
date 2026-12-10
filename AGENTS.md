# Gathered Type Daily Devotional

For a fresh install follow [docs/daily-devotional-setup.md](docs/daily-devotional-setup.md). Use an empty local PostgreSQL database, loopback addresses, filesystem media, and fresh secrets. Let the operator create the first administrator in the browser.

The Next.js reader is in `web/`. Reader strings live in `web/lib/i18n/`. Strapi content types live in `cms/src/api/`. Keep publication dates and scheduled publishing aligned with `SITE_TIMEZONE` on both apps. Verify shared changes with both services running against local PostgreSQL.

Keep credentials, uploads, database files, and build output out of version control. Keep third-party notices with bundled assets. The project ships source and, for each tagged release, container images of the CMS and the reader built by `.github/workflows/release.yml`. One image serves every installation, so keep installation settings out of image builds: both apps read them at start-up. Operators can still build their own admin.

## Database backups

The local Strapi plugin in `cms/src/plugins/database-backups/` owns the Super Admin Settings page, the admin-only routes, and the schedule and run history in Strapi's plugin store. `cms/config/cron-tasks.js` adds only the hourly backup check. Publishing and content-cache jobs are registered separately through `strapi.cron.add`.

Use `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, `BACKUP_S3_ACCESS_KEY_ID`, and `BACKUP_S3_SECRET_ACCESS_KEY` with a private bucket separate from media. `BACKUP_S3_REGION` and `BACKUP_S3_PREFIX` are optional. Keep the feature inert without the required storage settings. Keep credentials out of API responses and logs, keep database changes additive, and hold the PostgreSQL advisory lock through each streamed, verified backup and retention pass.

## How this repository is maintained

This is the open source project, and changes are made here directly. The maintainers also run a separate private installation of the same software. A feature meant for both is implemented in each, written here with invented names, content and examples. Nothing that identifies that installation belongs in this repository, its commit messages or its pull requests.

Maintainers commit with the project identity, the author of the existing commits on `main` (`git log -1 --format='%an <%ae>' origin/main`). A change goes through a pull request so the checks run, and reaches `main` as a fast-forward to the checked commit, so every commit on `main` carries the project identity. In your own installation or fork, change the code freely.
