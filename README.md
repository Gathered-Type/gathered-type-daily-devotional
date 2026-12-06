# Gathered Type Daily Devotional

A blog built for daily devotionals. Publish dated readings, Scripture, audio, and downloadable resources from Strapi. Readers can browse by day or search in English and Khmer. The app uses Next.js, PostgreSQL, and filesystem media. A fresh installation starts empty.

## Set up with a coding agent

Clone the repository and open it in your coding agent.

```sh
git clone https://github.com/Gathered-Type/gathered-type-daily-devotional.git
cd gathered-type-daily-devotional
```

> Follow docs/daily-devotional-setup.md to start a fresh local Gathered Type Daily Devotional. Ask me for our publication's time zone and reader language. Use an empty local PostgreSQL database, filesystem media and fresh local secrets. Start the Next.js reader site and Strapi CMS. Verify that the reader homepage and the Strapi admin open, then give me both addresses and how to stop them. Let me create my administrator account and publish my own content.

The [setup guide](docs/daily-devotional-setup.md) covers local setup, branding, publishing, and hosting. The [localization guide](docs/localization.md) covers languages and the publication timezone.

## Development

Use Node.js 24 (22.12 or later) and pnpm 10.32.1. See the [reader](web/README.md) and [CMS](cms/README.md) for checks and environment settings.

The source is [MIT licensed](LICENSE). This is a source-only release. Operators build the Strapi admin locally. Its CKEditor 5 dependency is GPL-2.0-or-later unless commercially licensed. See [third-party notices](THIRD_PARTY_NOTICES.md).
