"use client"

import { recordReaderAction } from "@/lib/reader-counters"
import { Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { message } from "@/lib/i18n"

interface ResourceDownloadButtonProps {
  resourceSlug: string
  documentId: string
  pdfId: number
  pdfName: string
  pdfSize?: string
  fullWidth?: boolean
}

export function ResourceDownloadButton({ resourceSlug, documentId, pdfId, pdfName, pdfSize, fullWidth = false }: ResourceDownloadButtonProps) {
  const label = pdfSize ? `${pdfName} (${pdfSize})` : pdfName

  const href = `/api/resources/${encodeURIComponent(resourceSlug)}/download/${pdfId}`

  return (
    <Button asChild size={fullWidth ? "lg" : "default"} className={fullWidth ? "w-full py-6 text-lg shadow-md gap-2" : "gap-2"}>
      <a href={href} download={pdfName}
        onClick={() => recordReaderAction("downloads", documentId)}
        onAuxClick={event => { if (event.button === 1) recordReaderAction("downloads", documentId) }}
      >
        <Download aria-hidden />
        {message("downloadFile", label)}
      </a>
    </Button>
  )
}
