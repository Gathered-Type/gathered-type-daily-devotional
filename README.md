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

## Run from published images

The quick way to run the project on a server is the [Docker Compose bundle](deploy/compose/README.md). It runs published images of the CMS and the reader with PostgreSQL, so nothing is built on the server. The same images serve every installation: addresses, language, name and every other setting are read when the containers start. Building from source, as above, remains the way to change the code.

## Development

Use Node.js 24 (22.12 or later) and pnpm 10.32.1. See the [reader](web/README.md) and [CMS](cms/README.md) for checks and environment settings.

The source is [MIT licensed](LICENSE). Each tagged release also publishes container images of the CMS and the reader. The CMS image contains the built Strapi admin. Its CKEditor 5 dependency is GPL-2.0-or-later unless commercially licensed, which needs your own build. See [third-party notices](THIRD_PARTY_NOTICES.md).
