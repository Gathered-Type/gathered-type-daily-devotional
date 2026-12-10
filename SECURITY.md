# Security

Report vulnerabilities using GitHub private vulnerability reporting on the [Gathered Type Daily Devotional repository](https://github.com/Gathered-Type/gathered-type-daily-devotional/security/advisories/new).

## CMS dependency audit exceptions

Reviewed December 4, 2026. The `css-what` entries were added December 9, 2026. Recheck when Strapi or the affected dependencies release compatible updates.

The [reviewed baseline](scripts/cms-audit-baseline.json) records each advisory, its severity, and the package locations reported by npm.

- [GHSA-rmxm-3fg6-px4f](https://github.com/advisories/GHSA-rmxm-3fg6-px4f) (`@hono/node-server`, moderate). The Hono adapter comes through Strapi’s MCP transport. The CMS serves its static files through Koa.
- [GHSA-qxr8-q827-836c](https://github.com/advisories/GHSA-qxr8-q827-836c) (`glob`, moderate). Strapi’s file discovery uses application-supplied glob configuration and never takes ignore patterns from reader requests.
- [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) (`glob`, moderate). Strapi uses local application paths for file discovery and never lets reader requests choose a glob root or working directory.
- [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) (`minimatch`, moderate). The affected copy is under glob and handles application-supplied file patterns outside reader request handling.
- [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) (`minimatch`, moderate). The affected copy is under glob, which the application uses for local file discovery outside reader request handling.
- [GHSA-wrjc-x8rr-h8h6](https://github.com/advisories/GHSA-wrjc-x8rr-h8h6) (`react-router`, moderate). Strapi uses React Router in its admin browser. The reader has separate routing and CMS content is not an admin navigation destination.
- [GHSA-337j-9hxr-rhxg](https://github.com/advisories/GHSA-337j-9hxr-rhxg) (`react-router`, moderate). The Strapi admin is a client-rendered app and does not use React Router’s server-rendered hydration path.
- [GHSA-7m2v-44vx-v55w](https://github.com/advisories/GHSA-7m2v-44vx-v55w) (`react-router`, moderate). Strapi’s client-side admin navigation uses application-defined routes and does not pass reader input to React Router redirects.
- [GHSA-x8j4-g9rr-8j87](https://github.com/advisories/GHSA-x8j4-g9rr-8j87) (`react-router`, high). Strapi uses React Router 6 in the admin browser, so reader requests never run the affected path matcher on the server.
- [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) (`zod`, high). The Zod 3 copy in koa-session validates server-configured options at startup. The separate koa-body copy uses patched Zod 4.6.7.
- [GHSA-4x64-245j-54h4](https://github.com/advisories/GHSA-4x64-245j-54h4) (`css-what`, moderate). This copy only formats error messages in Strapi’s optional webpack admin build. Its selectors come from that tool’s own style rules, never from reader or editor input.
- [GHSA-2xp8-p559-r942](https://github.com/advisories/GHSA-2xp8-p559-r942) (`css-what`, moderate). The affected parser sits under the error formatter of Strapi’s optional webpack admin build and only parses that tool’s own short selectors.
- [GHSA-9j36-46c5-8qff](https://github.com/advisories/GHSA-9j36-46c5-8qff) (`css-what`, moderate). The error formatter of Strapi’s optional webpack admin build never serializes selectors, and the CMS server does not load this copy.
