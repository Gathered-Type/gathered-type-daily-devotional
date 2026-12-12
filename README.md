# Gathered Type Daily Devotional

A blog built for daily devotionals. Publish dated readings, Scripture, audio, and downloadable resources from Strapi. Readers can browse by day or search in English and Khmer. The app uses Next.js, PostgreSQL, and filesystem media. A fresh installation starts empty.

## Self-host with an agent

[Hosting costs, Coolify, standalone Docker and local setup](setup/README.md)

Give your coding assistant this request.

> Help me self-host Daily Devotional from https://github.com/Gathered-Type/gathered-type-daily-devotional. Follow AGENTS.md and setup/README.md. Ask about my domain, region and budget. Compare one low-cost server with my existing hosting. Show me the total monthly cost before I pay. Set up Coolify or Docker in my account. Ask before spending, changing DNS or going public. Keep secrets out of chat. Ask for my publishing time zone and language. Connect the reader and CMS and check a dated reading. Verify sign-in and backups and leave me restart and update instructions.

The [setup guide](docs/daily-devotional-setup.md) covers local setup, branding, publishing, and hosting. The [localization guide](docs/localization.md) covers languages and the publication timezone.

## Development

Use Node.js 24 (22.12 or later) and pnpm 10.32.1. See the [reader](web/README.md) and [CMS](cms/README.md) for checks and environment settings.

The source is [MIT licensed](LICENSE). This is a source-only release. Operators build the Strapi admin locally. Its CKEditor 5 dependency is GPL-2.0-or-later unless commercially licensed. See [third-party notices](THIRD_PARTY_NOTICES.md).
