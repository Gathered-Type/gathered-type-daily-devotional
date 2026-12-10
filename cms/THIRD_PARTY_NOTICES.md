# CMS third-party notices

Gathered Type's own source is MIT-licensed. Installed packages retain their
upstream license terms. The repository contains dependency references and
patches to Publisher and Strapi's upload package. Tagged releases publish a Docker image that
contains the built admin JavaScript in `GPL` mode. Operators can also build both
locally. The CMS favicon is original artwork.

## CKEditor 5

The MIT-licensed `@_sh/strapi-plugin-ckeditor` adapter loads CKEditor 5 and its official React bridge. Both are dual-licensed under GPL-2.0-or-later or a commercial license. The
self-hosted admin uses the `GPL` setting by default. Operators with a
compatible self-hosted commercial license can set
`STRAPI_ADMIN_CKEDITOR_LICENSE_KEY` before `npm run build` or pass it as a
Docker build argument. The key is visible in the browser bundle.

Building and using the admin within one organization is ordinarily internal
use. If you give third parties copies of the GPL-mode integrated admin,
including by sending them its browser JavaScript, evaluate the GPL's
requirements for that combined work. Preserve the applicable notices and
license text and provide the corresponding source to recipients as the GPL
requires. MIT-licensed source can be included in a GPL-compatible combined
work with the MIT notices retained. A third-party notice alone does not satisfy
the corresponding-source requirement for distributing a built artifact. Where
other components carry incompatible terms, arrange compatible licenses before
redistributing the combination.

The reader uses HTML produced by the editor. This choice does not license the
content itself or load CKEditor into the reader.

[CKEditor licensing terms](https://ckeditor.com/legal/ckeditor-licensing-options/)
[CKEditor license-key configuration](https://ckeditor.com/docs/ckeditor5/latest/getting-started/licensing/license-key-and-activation.html)
[GNU GPL FAQ on distribution and web JavaScript](https://www.gnu.org/licenses/gpl-faq.html)

## Strapi and Publisher

Strapi Community Edition code is MIT. Strapi packages can also include
Enterprise Edition components covered by Strapi's separate terms. The CMS runs in Community Edition mode. The standard admin build still
contains Enterprise code, including audit-log JavaScript. Clear the applicable
license terms for the whole build before redistributing the admin or image.

Publisher is MIT. The patch makes its admin date and time picker use the
CMS site timezone. The patch applies to both distributed admin entry points.

The patch to Strapi's MIT-licensed upload package accepts a file only when its
detected content is an allowed type, and stores it with the matching suffix.

[Strapi copyright and license](licenses/strapi.txt)
[Publisher MIT copyright and license](licenses/strapi-plugin-publisher.txt)
[Publisher project](https://github.com/PluginPal/strapi-plugin-publisher)

## Other installed components

The platform-specific Sharp packages include libvips under
LGPL-3.0-or-later. Lightning CSS and Vercel Stega carry MPL-2.0. The
Browserslist and SPDX data packages carry Creative Commons attribution
licenses. The Node Docker base also includes separately licensed system
packages. Review the installed notices and applicable source requirements
before distributing a Docker image. The versioned npm dependency inventory
is in `package-lock.json`.
