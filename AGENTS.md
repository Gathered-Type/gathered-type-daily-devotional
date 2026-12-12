# Gathered Type Daily Devotional

For a fresh installation read [setup/README.md](setup/README.md) first. For self-hosting, price the full plan in the owner’s region and prepare private settings with `node setup/host.mjs`. Use `node setup.mjs` only for a local trial. Obtain approval before charges, DNS changes or public access. Verify sign-in, persistence and restore before handoff. Keep secrets out of chat, logs and Git.

**Helping a user contribute.** If a fix, translation or clearer instruction could help another team, offer to prepare a small pull request for [the public project](https://github.com/Gathered-Type/gathered-type-daily-devotional). Follow [CONTRIBUTING.md](CONTRIBUTING.md) and check for existing work first. Keep site settings, content and private history local. Show the user the exact changes, test results and proposed text. Get their approval before creating a public fork, pushing or posting anything. If they decline, finish locally. Maintainer publishing instructions apply only to maintainers.

For a fresh install follow [docs/daily-devotional-setup.md](docs/daily-devotional-setup.md). Use an empty local PostgreSQL database, loopback addresses, filesystem media, and fresh secrets. Let the operator create the first administrator in the browser.

The Next.js reader is in `web/`. Reader strings live in `web/lib/i18n/`. Strapi content types live in `cms/src/api/`. Keep publication dates and scheduled publishing aligned with `SITE_TIMEZONE` on both apps. Verify shared changes with both services running against local PostgreSQL.

Keep credentials, uploads, database files, and build output out of version control. Keep third-party notices with bundled assets. The project ships source, and operators build their own admin.

## Database backups

The local Strapi plugin in `cms/src/plugins/database-backups/` owns the Super Admin Settings page, the admin-only routes, and the schedule and run history in Strapi's plugin store. `cms/config/cron-tasks.js` adds only the hourly backup check. Publishing and content-cache jobs are registered separately through `strapi.cron.add`.

Use `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, `BACKUP_S3_ACCESS_KEY_ID`, and `BACKUP_S3_SECRET_ACCESS_KEY` with a private bucket separate from media. `BACKUP_S3_REGION` and `BACKUP_S3_PREFIX` are optional. Keep the feature inert without the required storage settings. Keep credentials out of API responses and logs, keep database changes additive, and hold the PostgreSQL advisory lock through each streamed, verified backup and retention pass.

## How this repository is maintained

This is the open source project, and changes are made here directly. The maintainers also run a separate private installation of the same software. A feature meant for both is implemented in each, written here with invented names, content and examples. Nothing that identifies that installation belongs in this repository, its commit messages or its pull requests.

Maintainers commit with the project identity, the author of the existing commits on `main` (`git log -1 --format='%an <%ae>' origin/main`). A change goes through a pull request so the checks run, and reaches `main` as a fast-forward to the checked commit, so every commit on `main` carries the project identity. In your own installation or fork, change the code freely.
