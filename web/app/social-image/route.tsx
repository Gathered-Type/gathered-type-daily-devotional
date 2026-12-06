import { ImageResponse } from "next/og"

export const dynamic = "force-static"

export function GET() {
  return new ImageResponse(
    <svg width="1200" height="630" viewBox="0 0 1200 630">
      <path fill="#f4e9d8" d="M0 0h1200v630H0z" />
      <circle cx="600" cy="267" r="154" fill="#edd4a8" />
      <path fill="#dfad85" d="M0 485c153-117 266-103 424-39s275 58 416-15 237-51 360 13v186H0z" />
      <path fill="#c68064" d="M0 537c186-58 276-24 433 9s295 19 431-20 219-66 336-43v147H0z" />
      <path fill="#fff7e8" stroke="#8b4939" strokeWidth="8" strokeLinejoin="round" d="M600 325c-57-50-119-65-201-54v147c87-9 150 10 201 52 51-42 114-61 201-52V271c-82-11-144 4-201 54z" />
      <path fill="none" stroke="#a8624d" strokeWidth="6" strokeLinecap="round" d="M600 325v145m-158-155c46 0 83 11 117 33m-117 14c46 0 83 11 117 33m199-80c-46 0-83 11-117 33m117 14c-46 0-83 11-117 33" />
    </svg>,
    { width: 1200, height: 630 },
  )
}
