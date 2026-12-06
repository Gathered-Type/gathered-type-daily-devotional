import { cn } from "@/lib/utils"

interface HighlightedTextProps {
  text: string
  highlight: string
  className?: string
  highlightClassName?: string
  maxLength?: number
}

export function HighlightedText({
  text,
  highlight,
  className = "",
  highlightClassName = "bg-yellow-200 dark:bg-yellow-800 rounded px-0.5",
  maxLength,
}: HighlightedTextProps) {
  // If no text, highlight, or if highlight isn't in text, just return the text
  if (!text || !highlight) {
    return (
      <span className={className}>
        {maxLength && text.length > maxLength ? text.substring(0, maxLength) + "..." : text}
      </span>
    )
  }

  // If the highlight isn't in the text (case insensitive), just return the text
  if (!text.toLowerCase().includes(highlight.toLowerCase())) {
    return (
      <span className={className}>
        {maxLength && text.length > maxLength ? text.substring(0, maxLength) + "..." : text}
      </span>
    )
  }

  // Split on highlight term and include term itself into parts using capture groups
  const escapedHighlight = highlight.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const regex = new RegExp(`(${escapedHighlight})`, "gi")
  const parts = text.split(regex)

  // If maxLength is specified, truncate the text around the first highlight
  if (maxLength && text.length > maxLength) {
    // Find the first highlight match
    const lowerText = text.toLowerCase()
    const lowerHighlight = highlight.toLowerCase()
    const firstMatchIndex = lowerText.indexOf(lowerHighlight)

    if (firstMatchIndex >= 0) {
      // Calculate start and end positions to show text around the highlight
      const halfLength = Math.floor((maxLength - highlight.length) / 2)
      let startPos = Math.max(0, firstMatchIndex - halfLength)
      let endPos = Math.min(text.length, firstMatchIndex + highlight.length + halfLength)

      // Adjust to not cut words
      if (startPos > 0) {
        const prevSpace = text.lastIndexOf(" ", startPos)
        if (prevSpace !== -1 && prevSpace > startPos - 20) {
          startPos = prevSpace + 1
        }
      }

      if (endPos < text.length) {
        const nextSpace = text.indexOf(" ", endPos)
        if (nextSpace !== -1 && nextSpace < endPos + 20) {
          endPos = nextSpace
        }
      }

      // Create the truncated text
      let truncatedText = text.substring(startPos, endPos)

      // Add ellipsis if needed
      if (startPos > 0) {
        truncatedText = "..." + truncatedText
      }
      if (endPos < text.length) {
        truncatedText = truncatedText + "..."
      }

      // Split the truncated text for highlighting
      const truncatedParts = truncatedText.split(regex)

      return (
        <span className={className}>
          {truncatedParts.map((part, i) => {
            const isHighlight = part.toLowerCase() === highlight.toLowerCase()
            return (
              <span key={i} className={isHighlight ? cn(highlightClassName) : undefined}>
                {part}
              </span>
            )
          })}
        </span>
      )
    }
  }

  // Regular case - highlight all occurrences
  return (
    <span className={className}>
      {parts.map((part, i) => {
        const isHighlight = part.toLowerCase() === highlight.toLowerCase()
        return (
          <span key={i} className={isHighlight ? cn(highlightClassName) : undefined}>
            {part}
          </span>
        )
      })}
    </span>
  )
}
