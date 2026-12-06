"use client"

import { message } from "@/lib/i18n"

import type React from "react"
import { useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface ResourceSearchBarProps {
  className?: string
  placeholder?: string
  compact?: boolean
  disabled?: boolean
}

export function ResourceSearchBar({
  className = "",
  placeholder = message("searchResourcesPlaceholder"),
  compact = false,
  disabled = false,
}: ResourceSearchBarProps) {
  const [query, setQuery] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()

  // Handle search submission
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (query.trim() && !disabled) {
      const trimmedQuery = query.trim()

      try {
        // Navigate to the resources page with search query
        router.push(`/resources?q=${encodeURIComponent(trimmedQuery)}`)
      } catch (error) {
        // Fallback to a simpler approach if encoding fails
        router.push(`/resources?q=${trimmedQuery}`)
      }
    }
  }

  // Clear search input
  const clearSearch = () => {
    setQuery("")
    if (inputRef.current) {
      inputRef.current.focus()
    }
  }

  return (
    <form onSubmit={handleSearch} className={`relative flex items-center ${className}`}>
      <div className="relative w-full">
        <Input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder} aria-label={placeholder}
          className={`pr-10 font-content ${compact ? "h-8 text-sm" : "h-10"} w-full focus-visible:ring-primary`}
          disabled={disabled}
        />
        {query && !disabled && (
          <button
            type="button"
            onClick={clearSearch}
            className="absolute right-10 top-1/2 -translate-y-1/2 p-0.5 rounded-sm text-muted-foreground hover:text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            disabled={disabled}
            aria-label={message("clearSearch")}
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        )}
        <Button
          type="submit"
          variant="ghost"
          size="icon"
          className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
          disabled={disabled}
        >
          <Search className="h-4 w-4" />
          <span className="sr-only">{message("searchResources")}</span>
        </Button>
      </div>
    </form>
  )
}
