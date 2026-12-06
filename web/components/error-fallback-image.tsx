"use client"

import Image from "next/image"
import { useState } from "react"

interface ErrorFallbackImageProps {
  src: string
  fallbackSrc: string
  alt: string
  fill?: boolean
  className?: string
  sizes?: string
  priority?: boolean
}

export function ErrorFallbackImage({
  src,
  fallbackSrc,
  alt,
  fill = false,
  className = "",
  sizes,
  priority = false,
}: ErrorFallbackImageProps) {
  const [failedSrc, setFailedSrc] = useState<string>()
  const imgSrc = failedSrc === src ? fallbackSrc : src
  const host = URL.parse(imgSrc)?.hostname
  const localCms = host === "localhost" || host === "127.0.0.1" || host === "[::1]"

  return (
    <Image
      src={imgSrc || "/devotional-art.svg"}
      alt={alt}
      fill={fill}
      unoptimized={localCms}
      className={className}
      sizes={sizes}
      priority={priority}
      onError={() => setFailedSrc(src)}
    />
  )
}
