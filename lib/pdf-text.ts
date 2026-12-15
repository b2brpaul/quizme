// Read a PDF in the browser (pdf.js): no upload, no size limit, exact text.
// Scanned PDFs (no text layer) can be rendered to JPEG pages instead, to be
// read by the AI in small batches.

/* eslint-disable @typescript-eslint/no-explicit-any */

const WORKER_SRC = "/pdf.worker.min.mjs" // copied from pdfjs-dist (pinned version)

async function loadPdf(file: File) {
  const pdfjs: any = await import("pdfjs-dist")
  pdfjs.GlobalWorkerOptions.workerSrc = WORKER_SRC
  const data = new Uint8Array(await file.arrayBuffer())
  return pdfjs.getDocument({ data }).promise
}

interface Row {
  y: number
  x: number
  height: number
  text: string
}

/** Group text items into visual lines, with blank lines between paragraphs. */
function pageLines(items: any[]): Row[] {
  const rows: Row[] = []
  for (const it of items) {
    if (typeof it.str !== "string") continue
    const x = it.transform[4]
    const y = it.transform[5]
    const height = Math.abs(it.transform[3]) || it.height || 10
    const last = rows[rows.length - 1]
    if (last && Math.abs(last.y - y) < height * 0.5) {
      const gap = x - last.x
      last.text += gap > height * 0.15 && !last.text.endsWith(" ") && !it.str.startsWith(" ") ? ` ${it.str}` : it.str
      last.x = x + (it.width ?? 0)
    } else if (it.str.trim()) {
      rows.push({ y, x: x + (it.width ?? 0), height, text: it.str })
    }
  }
  return rows.map((r) => ({ ...r, text: r.text.replace(/\s+/g, " ").trim() })).filter((r) => r.text)
}

const norm = (s: string) => s.replace(/\d+/g, "#").trim().toLowerCase()

export interface PdfText {
  text: string
  pages: number
  /** True when most pages have no text layer: a scan. */
  scanned: boolean
  /** Pages (1-based) without a text layer: images, scans, covers. */
  imagePages: number[]
}

/** A page with fewer letters than this has no usable text layer. */
const MIN_PAGE_CHARS = 40

export async function extractPdfText(file: File, onProgress?: (done: number, total: number) => void): Promise<PdfText> {
  const doc = await loadPdf(file)
  const pages: Row[][] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const content = await page.getTextContent()
    pages.push(pageLines(content.items))
    onProgress?.(i, doc.numPages)
  }

  // Running headers/footers: first/last lines repeated on many pages, page numbers.
  const edgeCount = new Map<string, number>()
  for (const rows of pages) {
    for (const r of [rows[0], rows[1], rows[rows.length - 2], rows[rows.length - 1]]) {
      if (r) edgeCount.set(norm(r.text), (edgeCount.get(norm(r.text)) ?? 0) + 1)
    }
  }
  const repeated = (t: string) => pages.length >= 4 && (edgeCount.get(norm(t)) ?? 0) >= Math.max(3, pages.length * 0.3)

  const out: string[] = []
  for (const rows of pages) {
    let prev: Row | null = null
    for (const r of rows) {
      if (/^[-–—\s]*\d{1,4}[-–—\s]*$/.test(r.text) || repeated(r.text)) continue
      const newParagraph = prev && prev.y - r.y > Math.max(prev.height, r.height) * 1.9
      if (newParagraph) out.push("")
      // Prose wrapped by the page width: join the line to the previous one
      // (verse keeps its breaks: each verse line starts with a capital).
      const last = out[out.length - 1]
      if (prev && !newParagraph && last && !/[.!?…:;»"]$/.test(last) && /^\p{Ll}/u.test(r.text)) {
        out[out.length - 1] = last.endsWith("-") ? last.slice(0, -1) + r.text : `${last} ${r.text}`
      } else {
        out.push(r.text)
      }
      prev = r
    }
    out.push("")
  }
  // Re-join words hyphenated across lines ("ennu-\nyeux").
  const text = out
    .join("\n")
    .replace(/(\p{L})-\n(\p{Ll})/gu, "$1$2")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
  // Decided page by page: a text PDF with a few image pages (cover,
  // photos) stays a text PDF; only a mostly empty one is a scan.
  const imagePages = pages
    .map((rows, i) => ({ i: i + 1, chars: rows.reduce((s, r) => s + r.text.replace(/[\s\d]/g, "").length, 0) }))
    .filter((p) => p.chars < MIN_PAGE_CHARS)
    .map((p) => p.i)
  const scanned = imagePages.length > doc.numPages / 2
  return { text, pages: doc.numPages, scanned, imagePages }
}

/** Render the given pages (1-based) to JPEG, for pages without text. */
export async function renderPdfPages(file: File, pageNumbers: number[], onProgress?: (done: number, total: number) => void): Promise<Blob[]> {
  const doc = await loadPdf(file)
  const n = pageNumbers.length
  const blobs: Blob[] = []
  for (let k = 0; k < n; k++) {
    const i = pageNumbers[k]
    if (i < 1 || i > doc.numPages) continue
    const page = await doc.getPage(i)
    const base = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: Math.min(2, 1400 / base.width) })
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(viewport.width)
    canvas.height = Math.round(viewport.height)
    await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport }).promise
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.8))
    if (blob) blobs.push(blob)
    onProgress?.(k + 1, n)
  }
  return blobs
}

/** Split a long text into chunks of about `size` chars on paragraph boundaries. */
export function chunkText(text: string, size = 10_000): string[] {
  const paras = text.split(/\n\s*\n/)
  const chunks: string[] = []
  let cur = ""
  for (const p of paras) {
    if (cur && cur.length + p.length + 2 > size) {
      chunks.push(cur)
      cur = ""
    }
    if (p.length > size) {
      for (let i = 0; i < p.length; i += size) chunks.push(p.slice(i, i + size))
      continue
    }
    cur = cur ? `${cur}\n\n${p}` : p
  }
  if (cur) chunks.push(cur)
  return chunks
}
