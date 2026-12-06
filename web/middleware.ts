import { NextResponse, type NextRequest } from "next/server"
import { createRateLimit, tooManyRequests, visitorKey } from "@/lib/public-request-limits"

const limitSearch = createRateLimit(20, 120)

export function middleware(request: NextRequest) {
  if (request.nextUrl.searchParams.get("q")?.trim()) {
    const retry = limitSearch(visitorKey(request))
    if (retry) return tooManyRequests(retry)
  }
  return NextResponse.next()
}

export const config = {
  matcher: ["/search", "/resources"],
  runtime: "nodejs",
}
