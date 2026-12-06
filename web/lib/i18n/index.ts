import { en } from "./en"
import { km } from "./km"
import { siteLocale } from "./locale"
import type { MessageCatalog, MessageKey } from "./types"

const catalogs: Record<string, Partial<MessageCatalog>> = { en, km }

export function message(key: MessageKey, ...values: Array<string | number>) {
  const text = catalogs[siteLocale.tag]?.[key] ?? catalogs[siteLocale.language]?.[key] ?? en[key]
  return text.replace(/\{(\d+)\}/g, (placeholder, index: string) => String(values[Number(index)] ?? placeholder))
}

const pluralRules = new Intl.PluralRules(siteLocale.tag)
type CountMessageKey = "resultsFor" | "archivePagination" | "resourcesPagination"

export function countMessage(key: CountMessageKey, count: number, ...values: string[]) {
  return message(pluralRules.select(count) === "one" ? `${key}One` : key, ...values)
}
