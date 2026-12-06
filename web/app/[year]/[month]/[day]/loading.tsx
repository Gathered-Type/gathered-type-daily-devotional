import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="container mx-auto px-4 py-6 md:py-10 max-w-full md:max-w-4xl">
      <div className="flex justify-between items-center mb-6">
        <Skeleton className="h-10 w-24" />
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-10 w-24" />
      </div>

      <Skeleton className="w-full h-[400px] rounded-lg" />
    </div>
  )
}
