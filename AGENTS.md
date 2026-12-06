# Gathered Type Daily Devotional

For a fresh install follow [docs/daily-devotional-setup.md](docs/daily-devotional-setup.md). Use an empty local PostgreSQL database, loopback addresses, filesystem media, and fresh secrets. Let the operator create the first administrator in the browser.

The Next.js reader is in `web/`. Reader strings live in `web/lib/i18n/`. Strapi content types live in `cms/src/api/`. Keep publication dates and scheduled publishing aligned with `SITE_TIMEZONE` on both apps. Verify shared changes with both services running against local PostgreSQL.

Keep credentials, uploads, database files, and build output out of version control. Keep third-party notices with bundled assets. The project ships source, and operators build their own admin.

## Database backups

The local Strapi plugin in `cms/src/plugins/database-backups/` owns the Super Admin Settings page, the admin-only routes, and the schedule and run history in Strapi's plugin store. `cms/config/cron-tasks.js` adds only the hourly backup check. Publishing and content-cache jobs are registered separately through `strapi.cron.add`.

Use `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, `BACKUP_S3_ACCESS_KEY_ID`, and `BACKUP_S3_SECRET_ACCESS_KEY` with a private bucket separate from media. `BACKUP_S3_REGION` and `BACKUP_S3_PREFIX` are optional. Keep the feature inert without the required storage settings. Keep credentials out of API responses and logs, keep database changes additive, and hold the PostgreSQL advisory lock through each streamed, verified backup and retention pass.
