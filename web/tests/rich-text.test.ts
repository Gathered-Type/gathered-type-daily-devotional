import assert from "node:assert/strict"
import test from "node:test"
import { legacyParagraph, sanitizeRichText } from "../lib/rich-text.ts"

function resolveImage(path: string) {
  const url = URL.parse(path, "https://media.example/")
  if (url?.origin === "https://media.example" && !url.username && !url.password) return url.href
}

test("rich text drops active markup, unsafe URLs, foreign namespaces and CSS", () => {
  const html = `<script>script sentinel</script><style>style sentinel</style>
    <p style="background: url(https://other.example/pixel)" onclick="void(0)">Text</p>
    <a href="javascript:void(0)">Bad link</a><a href="java&#x09;script:void(0)">Encoded link</a>
    <svg><foreignObject><p>SVG sentinel</p></foreignObject></svg>
    <math><mtext><p>MathML sentinel</p></mtext></math>
    <img src="/uploads/fixture.png" onerror="void(0)" srcset="https://other.example/pixel 1x">
    <img src="https://other.example/image.png"><img src="data:image/png,example">
    <figure class="media"><oembed url="https://other.example/video"></oembed></figure>
    <iframe src="https://other.example/video">Frame sentinel</iframe>`
  const safe = sanitizeRichText(html, resolveImage)
  assert.doesNotMatch(safe, /sentinel|javascript|href=|style=|on(?:click|error)|srcset=|other\.example|<(?:svg|math|script|style|iframe|oembed)\b/i)
  assert.match(safe, /<p>Text<\/p>/)
  assert.match(safe, /<img src="https:\/\/media.example\/uploads\/fixture.png" \/>/)
})

test("CKEditor headings, emphasis, lists, links, images, captions, quotes and tables survive", () => {
  const html = '<h2>Reading</h2><p><strong>Faith</strong> and <em>hope</em></p>' +
    '<ol start="3"><li>One</li></ol><ul><li>Two</li></ul>' +
    '<a href="https://example.org/" target="_blank">Read more</a>' +
    '<figure class="image image-style-side"><img src="/uploads/fixture.png" alt="A lamp"><figcaption>A lamp</figcaption></figure>' +
    '<blockquote><p>Be patient.</p></blockquote>' +
    '<figure class="table"><table><caption>Reading plan</caption><tbody><tr><th scope="row">Day</th><td colspan="2">Three</td></tr></tbody></table></figure>'
  const safe = sanitizeRichText(html, resolveImage)
  assert.equal(safe, html
    .replace('target="_blank"', 'target="_blank" rel="noopener noreferrer"')
    .replace('src="/uploads/fixture.png" alt="A lamp">', 'src="https://media.example/uploads/fixture.png" alt="A lamp" />'))
})

test("Jodit Khmer text, captioned images and downloaded files survive", () => {
  const html = '<p>ព្រះ​បន្ទូល <strong>សន្តិភាព</strong><br>១២៣</p>' +
    '<figure class="image"><img src="/uploads/sky.png" alt="Sky"><figcaption>Dawn</figcaption></figure>' +
    '<a href="https://media.example/guide.pdf" download="guide.pdf">Study guide</a>'
  assert.equal(sanitizeRichText(html, resolveImage), html
    .replace('<br>', '<br />')
    .replace('src="/uploads/sky.png" alt="Sky">', 'src="https://media.example/uploads/sky.png" alt="Sky" />')
    .replace('download="guide.pdf"', 'download="guide.pdf" rel="noopener noreferrer"'))
})

test("legacy paragraph text is escaped before sanitization", () => {
  assert.equal(
    sanitizeRichText(legacyParagraph('<strong>Text</strong> & "quotes"'), resolveImage),
    '<p>&lt;strong&gt;Text&lt;/strong&gt; &amp; "quotes"</p>',
  )
})
