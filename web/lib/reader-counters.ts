export type ReaderCounter = "views" | "audio-plays" | "downloads"

export function recordReaderAction(kind: ReaderCounter, documentId: string | undefined) {
  if (!documentId) return
  void fetch(`/api/counters/${kind}/${encodeURIComponent(documentId)}`, {
    method: "POST",
    credentials: "omit",
    keepalive: true,
  }).catch(() => {})
}
