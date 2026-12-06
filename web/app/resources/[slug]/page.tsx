import { absoluteUrl, siteConfig } from "@/lib/site-config"
import { contentLocale, siteLocale } from "@/lib/i18n/locale"
import { JsonLd } from "@/components/json-ld"
import { message } from "@/lib/i18n"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Tag, Folder, FileText } from "lucide-react"

// Enable ISR - revalidate every 6 hours (resources rarely change)
export const revalidate = 21600

import { Card, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { fetchResourceBySlug } from "@/lib/resource-api"
import { ErrorFallbackImage } from "@/components/error-fallback-image"
import { TagBadge } from "@/components/tag-badge"
import { CategoryBadge } from "@/components/category-badge"
import { Badge } from "@/components/ui/badge"
import { ResourceDownloadButton } from "@/components/resource-download-button"
import { constructMetadata } from "@/lib/metadata"

interface ResourcePageProps {
  params: Promise<{
    slug: string
  }>
}

export async function generateMetadata({ params: paramsPromise }: ResourcePageProps) {
  const params = await paramsPromise
  const resource = await fetchResourceBySlug(params.slug)

  if (!resource) {
    return constructMetadata({
      title: message("resourceMissing"),
      noIndex: true,
    })
  }

  return constructMetadata({
    title: resource.title,
    description: resource.description.replace(/<[^>]*>/g, "").substring(0, 160),
    path: `/resources/${encodeURIComponent(resource.slug)}`,
    keywords: [...resource.tags, ...resource.categories],
    image: resource.featuredImage,
  })
}

export default async function ResourcePage({ params: paramsPromise }: ResourcePageProps) {
  const params = await paramsPromise
  const resource = await fetchResourceBySlug(params.slug)

  if (!resource) {
    return notFound()
  }

  // Strapi upload metadata stores sizes in kilobytes.
  const formatFileSize = (kilobytes: number) => new Intl.NumberFormat(siteLocale.tag, {
    style: "unit",
    unit: kilobytes >= 1000 ? "megabyte" : "kilobyte",
    numberingSystem: siteLocale.numberingSystem,
    maximumFractionDigits: 1,
  }).format(kilobytes >= 1000 ? kilobytes / 1000 : kilobytes)

  // Check if there are any PDFs available
  const hasPdfs = resource.ebookPDFs && resource.ebookPDFs.length > 0

  // Add structured data for SEO
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: resource.title,
    description: resource.description.replace(/<[^>]*>/g, ""),
    author: resource.authors.map((author) => ({
      "@type": "Person",
      name: author,
    })),
    publisher: {
      "@type": "Organization",
      name: siteConfig.name,
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl(siteConfig.logo),
      },
    },
    datePublished: resource.publishedAt,
    image: absoluteUrl(resource.featuredImage || siteConfig.ogImage),
    url: absoluteUrl(`/resources/${encodeURIComponent(resource.slug)}`),
    inLanguage: contentLocale.tag,
    keywords: [...resource.tags, ...resource.categories].join(", "),
  }

  return (
    <main className="container mx-auto px-4 py-6 md:py-10 max-w-full md:max-w-5xl">
      <JsonLd data={jsonLd} />
      <div className="mb-6">
        <Link href="/resources" className="text-primary hover:underline flex items-center">
          ← {message("backResources")}
        </Link>
      </div>

      <Card className="border dark:border-border overflow-hidden">
        {/* Banner Featured Image */}
        <div className="relative w-full h-[200px] sm:h-[300px] md:h-[350px] overflow-hidden">
          {resource.featuredImage ? (
            <ErrorFallbackImage
              src={resource.featuredImage}
              fallbackSrc="/resource-art.svg"
              alt={resource.title}
              fill
              className="object-cover"
              sizes="100vw"
              priority
            />
          ) : (
            <ErrorFallbackImage
              src="/resource-art.svg"
              fallbackSrc="/resource-art.svg"
              alt=""
              fill
              className="object-cover"
              sizes="100vw"
              priority
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-background/90 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-6">
            <div className="flex flex-wrap gap-2 mb-2">
              {resource.categories.map((category) => (
                <Badge key={category} variant="secondary" className="shadow-sm">
                  {category}
                </Badge>
              ))}
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold font-heading text-foreground drop-shadow-sm">
              {resource.title}
            </h1>
            {resource.authors.length > 0 && (
              <p className="text-lg text-muted-foreground mt-2">
                <span className="mr-2">{message("by")}</span>
                {resource.authors.join(", ")}
              </p>
            )}
          </div>
        </div>

        <div className="p-6">
          {/* Description - only shown if there's no secondary image */}
          {!resource.secondaryImage && (
            <div className="mb-8">
              <div
                className="prose prose-lg max-w-none dark:prose-invert"
                lang={contentLocale.tag} dir={contentLocale.direction}
                dangerouslySetInnerHTML={{ __html: resource.description }}
              />
            </div>
          )}

          {/* Full-width Download Button */}
          {hasPdfs && (
            <div className="my-8">
              <ResourceDownloadButton
                resourceSlug={resource.slug}
                documentId={resource.documentId}
                pdfId={resource.ebookPDFs[0].id}
                pdfName={resource.ebookPDFs[0].name}
                pdfSize={formatFileSize(resource.ebookPDFs[0].size)}
                fullWidth={true}
              />
            </div>
          )}

          {/* Multiple PDFs (if more than one) */}
          {resource.ebookPDFs.length > 1 && (
            <div className="mt-8 pt-6 border-t">
              <h2 className="text-2xl font-bold mb-4 font-heading">{message("otherFiles")}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {resource.ebookPDFs.slice(1).map((pdf, index) => (
                  <div
                    key={index}
                    className="border dark:border-border rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-all"
                  >
                    <div className="bg-muted/30 p-4 flex items-center justify-between">
                      <div className="flex items-center">
                        <FileText className="h-5 w-5 mr-2 text-primary" />
                        <span className="font-medium truncate max-w-[150px]">{pdf.name}</span>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        {formatFileSize(pdf.size)}
                      </Badge>
                    </div>

                    <div className="p-4">
                      <ResourceDownloadButton
                        resourceSlug={resource.slug}
                        documentId={resource.documentId}
                        pdfId={pdf.id}
                        pdfName={pdf.name}
                        fullWidth={false}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Secondary Image (if available) */}
          {resource.secondaryImage && (
            <div className="mt-8 pt-6 border-t clearfix">
              {/* Image - float left on all screen sizes */}
              <div className="float-left mr-6 mb-4 w-full sm:w-1/2 md:w-2/5 lg:w-1/3 h-[300px] rounded-lg overflow-hidden">
                <div className="relative w-full h-full">
                  <ErrorFallbackImage
                    src={resource.secondaryImage}
                    fallbackSrc="/resource-art.svg"
                    alt=""
                    fill
                    className="object-contain"
                    sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 40vw, 33vw"
                  />
                </div>
              </div>

              {/* Description - text will naturally wrap around the floated image */}
              <div
                className="prose prose-lg max-w-none dark:prose-invert"
                lang={contentLocale.tag} dir={contentLocale.direction}
                dangerouslySetInnerHTML={{ __html: resource.description }}
              />
            </div>
          )}

          {/* Tags and Categories */}
          <div className="mt-8 pt-6 border-t">
            <div className="grid gap-6 sm:grid-cols-2">
              {resource.categories.length > 0 && (
                <div>
                  <h3 className="font-medium mb-3 font-heading text-lg flex items-center">
                    <Folder className="h-4 w-4 mr-2" />
                    {message("category")}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {resource.categories.map((category) => (
                      <CategoryBadge key={category} category={category} />
                    ))}
                  </div>
                </div>
              )}

              {resource.tags.length > 0 && (
                <div>
                  <h3 className="font-medium mb-3 font-heading text-lg flex items-center">
                    <Tag className="h-4 w-4 mr-2" />
                    {message("tag")}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {resource.tags.map((tag) => (
                      <TagBadge key={tag} tag={tag} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <CardFooter className="flex flex-col sm:flex-row gap-4 justify-center border-t p-6">
          <Button asChild variant="outline" className="w-full sm:w-auto font-heading bg-transparent">
                <Link href="/resources" className="flex items-center justify-center w-full">
              {message("backResources")}
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full sm:w-auto font-heading bg-transparent">
                <Link href="/" className="flex items-center justify-center w-full">
              {message("backHome")}
            </Link>
          </Button>
        </CardFooter>
      </Card>
    </main>
  )
}
