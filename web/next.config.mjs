import { imageOrigins } from "./lib/image-origins.mjs"

const remotePatterns = imageOrigins.map((origin) => {
  const url = new URL(origin)
  return { protocol: url.protocol.slice(0, -1), hostname: url.hostname, port: url.port, pathname: "/**" }
})

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    cpus: 2,
    staticGenerationMaxConcurrency: 2,
    webpackMemoryOptimizations: true,
  },
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: process.env.DEVOTIONAL_TSRS_CHECKED === "1" },
  images: {
    remotePatterns,
    deviceSizes: [640, 750, 828, 1080, 1200],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
  },
}

export default nextConfig
