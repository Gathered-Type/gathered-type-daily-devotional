// Keep the query used for highlighting aligned with the CMS search phrase.
export function normalizeSearchTerm(value: string): string {
  return value.normalize("NFC").replace(/\u200B/g, "").replace(/\s+/g, " ").trim()
}
