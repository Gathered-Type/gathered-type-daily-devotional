# CMS third-party notices

Gathered Type's own source is MIT-licensed. Installed packages retain their
upstream license terms. The repository contains dependency references and
patches to Publisher and Strapi's upload package. Operators build the admin JavaScript and Docker image
locally. The CMS favicon is original artwork.

## Jodit

The admin uses the [Jodit editor](https://github.com/xdan/jodit) under the
[MIT license](public/licenses/jodit.txt). Keep its copyright and permission
notice with copies of the editor. The CMS serves this notice at
`/licenses/jodit.txt`. The reader renders the saved HTML without loading Jodit.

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
