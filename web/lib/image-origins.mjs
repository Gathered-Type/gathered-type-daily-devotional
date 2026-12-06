const extra = (process.env.SITE_IMAGE_ORIGINS ?? "").split(",")
const sources = [process.env.STRAPI_API_URL, process.env.STRAPI_MEDIA_URL, ...extra]

export const imageOrigins = Array.from(new Set(sources.filter(value => value?.trim()).map(value => {
  const url = new URL(value.trim())
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.hostname.includes("*")) {
    throw new Error("Image sources must be explicit HTTP or HTTPS origins without credentials")
  }
  return url.origin
})))
