# Gathered Type Daily Devotional

A blog built for daily devotionals. Publish dated readings, Scripture, audio, and downloadable resources from Strapi. Readers can browse by day or search in English and Khmer. The app uses Next.js, PostgreSQL, and filesystem media. A fresh installation starts empty.

## Launch Daily Devotional with your AI agent

Readers see today’s devotional. Editors publish from a separate Strapi dashboard. Choose your time zone and two web addresses, one for readers and one for editors.

You own the hosting account and pay the provider directly. Copy this prompt into an AI coding agent that can run commands.

```text
Help me launch Daily Devotional from
https://github.com/Gathered-Type/gathered-type-daily-devotional
Read AGENTS.md and setup/README.md. Ask about my domain, budget and region.
Compare my existing hosting, if any, with a low-cost server. Estimate the
monthly bill including backups and email. Use Coolify or Docker in my account.
Ask before spending money, changing DNS or making the site public.
Keep secrets out of chat. Ask for my publishing time zone and language. Connect
the reader and CMS and check a dated reading.
Check sign-in, storage and backups. Show me how to restart and update it.
If we fix a setup problem others may face, offer to draft a pull request. Keep
our details private and ask before sharing anything.
```

**Prefer to do it yourself?** [Set up Coolify](setup/README.md#recommended-for-a-dashboard), [use Docker with automatic HTTPS](setup/README.md#alternative-for-one-vps-without-a-dashboard) or [try it locally](setup/README.md#optional-local-trial) before renting a server.

<details>
<summary>Instructions for AI agents</summary>

Read [AGENTS.md](AGENTS.md) and the [setup guide](setup/README.md) first. Preserve existing installations. For a new server, prepare private settings with `node setup/host.mjs YOUR_HOSTNAME --json`. After the owner fills in missing values, add `--check` to validate them. For a local trial only, use `node setup.mjs check --json`, then `node setup.mjs start --json`. Verify a running trial with `node setup.mjs verify --json`. Keep credentials in private settings.

</details>

**Help other teams.** Did you make setup easier or fix a bug? Your agent can [prepare a pull request](CONTRIBUTING.md) for you to review. For example, you could share a fix for a reading that appears on the wrong day while keeping the devotional text, recordings and reader data private.

The [setup guide](docs/daily-devotional-setup.md) covers local setup, branding, publishing, and hosting. The [localization guide](docs/localization.md) covers languages and the publication timezone.

## Development

Use Node.js 24 (22.12 or later) and pnpm 10.32.1. See the [reader](web/README.md) and [CMS](cms/README.md) for checks and environment settings.

The source is [MIT licensed](LICENSE). This is a source-only release. Operators build the Strapi admin locally. Its CKEditor 5 dependency is GPL-2.0-or-later unless commercially licensed. See [third-party notices](THIRD_PARTY_NOTICES.md).
