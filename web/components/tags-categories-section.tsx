import { message } from "@/lib/i18n"
import { TagBadge } from "@/components/tag-badge"
import { CategoryBadge } from "@/components/category-badge"
import { Tag, Folder } from "lucide-react"

interface TagsCategoriesSectionProps {
  tags?: string[]
  categories?: string[]
}

export function TagsCategoriesSection({ tags = [], categories = [] }: TagsCategoriesSectionProps) {
  if (tags.length === 0 && categories.length === 0) {
    return null
  }

  return (
    <div className="pt-6 mt-6 border-t">
      <div className="rounded-lg p-2 sm:p-4">
        {tags.length > 0 && (
          <div className="mb-6">
            <h3 className="font-medium mb-3 font-heading text-lg sm:text-xl flex items-center">
              <Tag className="h-4 w-4 sm:h-5 sm:w-5 mr-2" />
              {message("tag")}
            </h3>
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <TagBadge key={tag} tag={tag} />
              ))}
            </div>
          </div>
        )}

        {categories.length > 0 && (
          <div>
            <h3 className="font-medium mb-3 font-heading text-lg sm:text-xl flex items-center">
              <Folder className="h-4 w-4 sm:h-5 sm:w-5 mr-2" />
              {message("category")}
            </h3>
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <CategoryBadge key={category} category={category} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
