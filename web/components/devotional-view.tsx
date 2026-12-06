"use client"

import { useEffect, useRef } from "react"
import { recordReaderAction } from "@/lib/reader-counters"

export function DevotionalView({ documentId }: { documentId: string }) {
  const counted = useRef<string>(undefined)

  useEffect(() => {
    function recordVisibleView() {
      if (document.visibilityState !== "visible" || counted.current === documentId) return
      counted.current = documentId
      recordReaderAction("views", documentId)
    }

    recordVisibleView()
    document.addEventListener("visibilitychange", recordVisibleView)
    return () => document.removeEventListener("visibilitychange", recordVisibleView)
  }, [documentId])

  return null
}
