import Link from "next/link"
import { message } from "@/lib/i18n"

export default function NotFound() {
  return (
    <main className="container mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-heading">{message("pageMissing")}</h1>
      <Link href="/" className="mt-5 inline-block text-primary underline">{message("backHome")}</Link>
    </main>
  )
}
