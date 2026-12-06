import { encode } from "html-entities"
import sanitizeHtml from "sanitize-html"

export function legacyParagraph(text: string) {
  return `<p>${encode(text, { mode: "specialChars" })}</p>`
}

export function sanitizeRichText(html: string, resolveImage: (url: string) => string | undefined) {
  return sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6", "strong", "b", "em", "i", "u", "s",
      "sub", "sup", "ul", "ol", "li", "a", "img", "figure", "figcaption", "blockquote", "pre", "code",
      "table", "caption", "colgroup", "col", "thead", "tbody", "tfoot", "tr", "th", "td",
    ],
    allowedAttributes: {
      a: ["href", "title", "download", { name: "target", values: ["_blank"] }, "rel"],
      img: ["src", "alt", "title", "width", "height"],
      ol: ["start", "reversed", "type"],
      td: ["colspan", "rowspan"],
      th: ["colspan", "rowspan", "scope"],
      col: ["span"],
    },
    allowedClasses: {
      figure: ["image", "image_resized", "image-style-*", "table"],
      img: ["image-inline", "image-style-*"],
      code: ["language-*"],
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["http", "https"] },
    allowProtocolRelative: false,
    nonTextTags: ["script", "style", "textarea", "option", "svg", "math", "iframe", "object", "embed", "oembed", "template"],
    transformTags: {
      a: (tagName, attribs) => ({ tagName, attribs: { ...attribs, rel: "noopener noreferrer" } }),
      img: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, src: attribs.src && !/^[\s]*[/\\]{2}/.test(attribs.src) ? resolveImage(attribs.src) ?? "" : "" },
      }),
    },
    exclusiveFilter: frame => frame.tag === "img" && !frame.attribs.src,
  })
}
