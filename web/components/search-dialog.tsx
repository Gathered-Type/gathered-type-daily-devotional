"use client"

import { message } from "@/lib/i18n"

import { useState } from "react"
import { Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { SearchBar } from "@/components/search-bar"

export function SearchDialog() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label={message("search")} className="h-9 w-9">
        <Search className="h-4 w-4" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined} className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="font-heading">{message("search")}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <SearchBar placeholder={message("searchPlaceholder")} className="w-full" />
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
