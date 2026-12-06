"use client"

import dynamic from "next/dynamic"

// Dynamically import the AudioPlayer component with SSR disabled
const AudioPlayer = dynamic(() => import("@/components/audio-player"), { ssr: false })

interface AudioPlayerWrapperProps {
  audioUrl: string
  title?: string
  documentId?: string
}

export function AudioPlayerWrapper({ audioUrl, title, documentId }: AudioPlayerWrapperProps) {
  return <AudioPlayer key={documentId + ":" + audioUrl} audioUrl={audioUrl} title={title} documentId={documentId} />
}
