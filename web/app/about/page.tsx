import Link from "next/link"
import { message } from "@/lib/i18n"
import { constructMetadata } from "@/lib/metadata"
import { siteConfig } from "@/lib/site-config"

export const metadata = constructMetadata({ title: message("about"), path: "/about" })

export default function AboutPage() {
  return (
    <main className="container mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-heading">{message("about")}</h1>
      <p className="mt-5 text-lg">{siteConfig.description}</p>
      <p className="mt-4 text-base text-muted-foreground">{message("aboutCopy")}</p>
      <Link href="/archive" className="mt-6 inline-block text-base text-primary underline">{message("viewArchive")}</Link>
    </main>
  )
}
