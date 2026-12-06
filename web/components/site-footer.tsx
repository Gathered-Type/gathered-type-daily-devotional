import Link from "next/link"
import { message } from "@/lib/i18n"
import { siteConfig } from "@/lib/site-config"

const links = [
  { href: "/", label: "home" },
  { href: "/archive", label: "archive" },
  { href: "/resources", label: "resources" },
  { href: "/about", label: "about" },
] as const

export function SiteFooter() {
  const socialLinks = siteConfig.socialLinks.filter(({ url }) => url)

  return (
    <footer className="border-t bg-background">
      <div className="container mx-auto flex flex-col gap-6 px-4 py-10 md:flex-row md:justify-between">
        <div className="max-w-sm">
          <p className="font-heading font-semibold">{siteConfig.name}</p>
          <p className="mt-2 text-base text-muted-foreground">{siteConfig.description}</p>
        </div>
        <nav className="flex flex-wrap items-start gap-x-5 gap-y-2 text-base">
          {links.map(({ href, label }) => (
            <Link key={href} href={href} className="hover:text-primary">{message(label)}</Link>
          ))}
        </nav>
        {socialLinks.length > 0 && (
          <div>
            <p className="mb-2 text-base font-semibold">{message("follow")}</p>
            <ul className="flex flex-wrap gap-4 text-base">
              {socialLinks.map(({ name, url }) => <li key={name}><a href={url} className="hover:text-primary">{name}</a></li>)}
            </ul>
          </div>
        )}
      </div>
    </footer>
  )
}
