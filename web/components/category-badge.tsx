import Link from "next/link"
import { cn } from "@/lib/utils"

interface CategoryBadgeProps {
  category: string
  size?: "sm" | "md" | "lg"
  className?: string
}

export function CategoryBadge({ category, size = "md", className }: CategoryBadgeProps) {
  const sizeClasses = {
    sm: "text-sm py-0.5 px-2",
    md: "text-base py-1 px-3",
    lg: "text-lg py-1.5 px-4",
  }

  return (
    <Link href={`/categories/${encodeURIComponent(category)}`}>
      <div
        className={cn(
          "inline-flex items-center rounded-full border border-border hover:bg-muted transition-colors cursor-pointer font-content",
          sizeClasses[size],
          className,
        )}
      >
        <span>{category}</span>
      </div>
    </Link>
  )
}
