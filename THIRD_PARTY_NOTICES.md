# Third-party notices

This repository ships source. Each tagged release also publishes two container images built from it by `.github/workflows/release.yml`. The source of an image is this repository at the release tag, with the exact dependency versions in `cms/package-lock.json` and `web/pnpm-lock.yaml`. Each image is labelled with that tag and commit.

- The CMS image contains the built Strapi admin. It integrates CKEditor 5 in its GPL-2.0-or-later mode and Strapi's standard admin build. Operators with a commercial CKEditor license build the admin themselves.
- The reader image contains the built reader, its fonts and its runtime packages.

- [CMS dependencies and CKEditor 5 terms](cms/THIRD_PARTY_NOTICES.md)
- [Reader font and UI notices](web/licenses/README.md)
