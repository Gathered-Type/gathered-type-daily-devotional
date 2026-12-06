"use client"

import { message } from "@/lib/i18n"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface SearchBarProps {
  className?: string
  placeholder?: string
  compact?: boolean
  disabled?: boolean
}

export function SearchBar({
  className = "",
  placeholder = message("searchPlaceholder"),
  compact = false,
  disabled = false,
}: SearchBarProps) {
  const [query, setQuery] = useState("")
  const [isFocused, setIsFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()

  // Handle search submission
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (query.trim() && !disabled) {
      const trimmedQuery = query.trim()
      router.push(`/search?q=${encodeURIComponent(trimmedQuery)}`)
    }
  }

  // Clear search input
  const clearSearch = () => {
    setQuery("")
    if (inputRef.current) {
      inputRef.current.focus()
    }
  }

  // Handle keyboard shortcut (Ctrl+K or Cmd+K) to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault()
        if (inputRef.current && !disabled) {
          inputRef.current.focus()
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [disabled])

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
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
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
          <span className="sr-only">{message("search")}</span>
        </Button>
      </div>
      {!compact && !disabled && !className.includes("search-results-page") && (
        <div className="hidden md:flex items-center ml-2 text-xs text-muted-foreground">
          <kbd className="px-1.5 py-0.5 bg-muted border rounded text-[10px]">
            {navigator.platform.indexOf("Mac") === 0 ? "⌘" : "Ctrl"}
          </kbd>
          <span className="mx-0.5">+</span>
          <kbd className="px-1.5 py-0.5 bg-muted border rounded text-[10px]">K</kbd>
        </div>
      )}
    </form>
  )
}
