import Link from "next/link"
import { message } from "@/lib/i18n"
import { Suspense } from "react"

import { Button } from "@/components/ui/button"
import { LatestDevotionalsSuggestions } from "@/components/latest-devotionals-suggestions"

export default function NotFound() {
  return (
    <div className="container mx-auto px-4 py-12 max-w-full md:max-w-4xl">
      <div className="text-center mb-12">
        <h2 className="text-2xl md:text-3xl font-bold mb-4 font-heading">{message("noDevotionalThatDay")}</h2>
        <p className="text-muted-foreground mb-8 font-content">{message("tryAnotherDay")}</p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button variant="default" className="font-heading">
            <Link href="/">{message("backHome")}</Link>
          </Button>
          <Button asChild variant="outline" className="font-heading">
            <Link href="/archive">{message("viewArchive")}</Link>
          </Button>
        </div>
      </div>

      <div className="mt-8 border-t pt-8">

        {/* Use regular HTML anchor tags instead of Next.js Link to force a full page navigation */}
        <Suspense fallback={<div className="text-center">{message("loading")}</div>}>
          <LatestDevotionalsSuggestions />
        </Suspense>
      </div>
    </div>
  )
}
