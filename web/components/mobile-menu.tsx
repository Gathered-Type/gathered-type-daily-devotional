"use client"

import { message } from "@/lib/i18n"

import { useState, useEffect, useRef } from "react"
import { usePathname } from "next/navigation"
import Link from "next/link"
import { Menu, X, Home, Archive, BookOpen, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function MobileMenu() {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const pathname = usePathname()

  // Handle click outside to close
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside)
      // Prevent body scrolling when menu is open
      document.body.style.overflow = "hidden"
    } else {
      document.body.style.overflow = ""
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
      document.body.style.overflow = ""
    }
  }, [isOpen])

  // Close menu when route changes
  useEffect(() => {
    setIsOpen(false)
  }, [pathname])

  // Handle escape key
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener("keydown", handleEscape)
    }

    return () => {
      document.removeEventListener("keydown", handleEscape)
    }
  }, [isOpen])

  const menuItems = [
    { href: "/", label: message("home"), icon: Home },
    { href: "/archive", label: message("archive"), icon: Archive },
    { href: "/resources", label: message("resources"), icon: BookOpen },
    { href: "/about", label: message("about"), icon: Info },
  ]

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="icon"
        className="ml-1"
        aria-label={message(isOpen ? "closeMenu" : "openMenu")}
        aria-expanded={isOpen}
        aria-controls="mobile-menu"
        onClick={() => setIsOpen(!isOpen)}
      >
        <Menu className="h-5 w-5" />
      </Button>

      {/* Full-screen overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-[100] bg-black/50" aria-hidden="true" onClick={() => setIsOpen(false)} />
      )}

      {/* Menu panel */}
      <div
        id="mobile-menu"
        ref={menuRef}
        className={cn(
          "fixed inset-y-0 right-0 z-[101] w-[280px] bg-background shadow-xl transition-transform duration-300 ease-in-out",
          isOpen ? "translate-x-0" : "translate-x-full",
        )}
        role="dialog"
        aria-modal="true"
        aria-label={message("mainMenu")}
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        {/* Header with close button */}
        <div className="flex items-center justify-between border-b p-4">
          <h2 className="text-lg font-medium font-heading">{message("menu")}</h2>
          <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)} aria-label={message("closeMenu")}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Navigation links */}
        <nav className="p-4">
          <ul className="space-y-2">
            {menuItems.map((item) => {
              const isActive = pathname === item.href || (item.href !== "/" && pathname?.startsWith(item.href))

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={cn(
                      "flex items-center py-3 px-4 text-base font-medium rounded-md transition-colors",
                      "active:bg-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isActive ? "bg-primary/10 text-primary font-semibold" : "hover:bg-muted",
                    )}
                    onClick={() => setIsOpen(false)}
                  >
                    <item.icon className="mr-3 h-5 w-5" />
                    {item.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

      </div>
    </div>
  )
}
