"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ThemeToggle } from "@/components/theme-toggle"
import { SearchBar } from "@/components/search-bar"
import { SearchDialog } from "@/components/search-dialog"
import { MobileMenu } from "@/components/mobile-menu"
import { message } from "@/lib/i18n"
import { cn } from "@/lib/utils"

const navItems = [
  { href: "/archive", label: "archive" },
  { href: "/resources", label: "resources" },
] as const

export function SiteHeader({ name, logo }: { name: string; logo: string }) {
  const pathname = usePathname()

  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <div className="container mx-auto flex min-h-16 items-center justify-between gap-2 px-4 py-2">
        <Link href="/" className="flex min-w-0 items-center gap-2.5 font-heading font-bold">
          <Image src={logo} alt="" width={40} height={40} unoptimized className="h-9 w-9 shrink-0 rounded-lg object-contain" />
          <span className="min-w-0 break-words text-base sm:text-lg">{name}</span>
        </Link>
        <nav className="hidden items-center gap-6 lg:flex">
          {navItems.map(({ href, label }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`)
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={cn("whitespace-nowrap text-base font-medium hover:text-primary", active && "text-primary")}>
                {message(label)}
              </Link>
            )
          })}
          <div className="w-56 xl:w-72"><SearchBar compact /></div>
          <ThemeToggle />
        </nav>
        <div className="flex shrink-0 items-center gap-1 lg:hidden">
          <SearchDialog />
          <ThemeToggle />
          <MobileMenu />
        </div>
      </div>
    </header>
  )
}
