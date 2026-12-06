# Localizing Daily Devotional

Choose the primary reader language in `web/.env.local` or the reader's production environment. English and Khmer ship with the app.

```dotenv
NEXT_PUBLIC_SITE_LOCALE=km-KH
NEXT_PUBLIC_CONTENT_LOCALE=
SITE_TIMEZONE=Asia/Phnom_Penh
```

`NEXT_PUBLIC_SITE_LOCALE` takes a BCP 47 language tag. A regional tag uses its base language's catalog unless a regional catalog is registered. It controls interface text, dates, numbers, and page language and direction. Set `NEXT_PUBLIC_CONTENT_LOCALE` when authored material uses a different language. It defaults to the reader locale and describes the text entered in Strapi. Each devotional has one set of authored fields and one dated URL. Editors supply the title, text, Bible references, and media in the intended language. The Strapi admin has its own interface language settings.

Set the same IANA `SITE_TIMEZONE` in both apps. It determines the publication day and how the Publisher picker interprets a scheduled time. Editors can set `DatePublished` for a different calendar day. Devotional and resource search match English and Khmer, including Khmer text with optional zero-width spaces.

## Add a reader language

1. Copy the [English catalog](../web/lib/i18n/en.ts) into `web/lib/i18n/` and translate its values. Keep the existing keys and placeholders such as `{0}` and `{1}`.
2. Register the language in the [catalog registry](../web/lib/i18n/index.ts). Missing messages fall back to the base language and then English.
3. Select the locale, rebuild the reader, and check the homepage, calendar, search, and a published devotional on desktop and mobile with a fluent reader.

See the [Gathered Type suite language guide](https://github.com/Gathered-Type/gathered-type-blog/blob/main/docs/suite-languages.md) for companion apps.
