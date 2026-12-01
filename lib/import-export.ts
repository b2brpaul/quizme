// Import/export helpers for flashcards.
// Pure functions with no server dependencies: all parsing happens in the browser,
// nothing is uploaded until the user saves.

export interface ParsedCard {
  question: string
  answer: string
}

export interface ParseResult {
  cards: ParsedCard[]
  skipped: number
  format: "anki" | "csv" | "tsv"
}

export interface ExportCard {
  question: string
  answer: string
  folder_id: string | null
  leitner_box: number
  next_review_at: string
  review_count: number
  correct_count: number
}

export const MAX_IMPORT_CARDS = 500
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024

const HTML_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
}

function decodeEntities(text: string): string {
  return text.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (match) => HTML_ENTITIES[match] ?? match)
}

function stripHtml(html: string): string {
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(div|p|li|tr)>/gi, "\n")
      .replace(/<[^>]*>/g, "")
  )
}

function stripMedia(text: string): string {
  return text.replace(/\[sound:[^\]]*\]/gi, "").replace(/<img[^>]*>/gi, "")
}

// Anki escapes newlines as literal \n and backslashes as \\ in its exports
function unescapeAnki(text: string): string {
  return text.replace(/\\n/g, "\n").replace(/\\\\/g, "\\")
}

// Excel and other Windows tools prepend a UTF-8 BOM to CSV files
function stripBom(text: string): string {
  return text.replace(/^\uFEFF/, "")
}

// Splits one delimited line, honouring quoted fields ("..." with "" escapes)
function splitLine(line: string, separator: string): string[] {
  const fields: string[] = []
  let current = ""
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (inQuotes) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          current += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        current += char
      }
    } else if (char === '"') {
      inQuotes = true
    } else if (char === separator) {
      fields.push(current)
      current = ""
    } else {
      current += char
    }
  }
  fields.push(current)
  return fields
}

const HEADER_QUESTION = /^(question|front|prompt|carte)$/i
const HEADER_ANSWER = /^(answer|back|solution|réponse|reponse)$/i

function looksLikeHeader(cells: string[]): boolean {
  return (
    cells.length >= 2 &&
    HEADER_QUESTION.test(cells[0].trim()) &&
    HEADER_ANSWER.test(cells[1].trim())
  )
}

// Anki "Basic" text export. Handles the metadata headers Anki writes
// (#separator:tab / #separator:Comma, #html:true), escaped newlines,
// HTML content and embedded media references.
export function parseAnkiExport(raw: string): ParseResult {
  const lines = stripBom(raw).split(/\r?\n/)
  let separator = "\t"
  let isHtml = false
  let start = 0

  while (start < lines.length) {
    const line = lines[start]
    if (line.startsWith("#separator:")) {
      const value = line.slice("#separator:".length).trim().toLowerCase()
      if (value === "comma") separator = ","
      else if (value === "semicolon") separator = ";"
      else if (value === "space") separator = " "
      else separator = "\t"
      start++
      continue
    }
    if (/^#html:/i.test(line)) {
      isHtml = /^#html:\s*true/i.test(line)
      start++
      continue
    }
    if (line.startsWith("#") || line.trim() === "") {
      start++
      continue
    }
    break
  }

  const cards: ParsedCard[] = []
  let skipped = 0

  for (let i = start; i < lines.length; i++) {
    if (lines[i].trim() === "") continue
    const cells = splitLine(lines[i], separator)
    let question = cells[0] ?? ""
    let answer = cells[1] ?? ""
    question = unescapeAnki(question)
    answer = unescapeAnki(answer)
    if (isHtml) {
      question = stripHtml(stripMedia(question))
      answer = stripHtml(stripMedia(answer))
    }
    question = question.trim()
    answer = answer.trim()
    if (!question || !answer) {
      skipped++
      continue
    }
    if (cards.length < MAX_IMPORT_CARDS) {
      cards.push({ question, answer })
    } else {
      skipped++
    }
  }

  return { cards, skipped, format: "anki" }
}

// Parses the whole text into records, honouring quoted fields — including
// newlines INSIDE quoted fields (multi-line answers are common in CSV exports).
function splitRecords(text: string, separator: string): string[][] {
  const records: string[][] = []
  let fields: string[] = []
  let current = ""
  let inQuotes = false
  let i = 0

  while (i < text.length) {
    const char = text[i]
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          current += '"'
          i += 2
        } else {
          inQuotes = false
          i++
        }
      } else {
        current += char
        i++
      }
      continue
    }
    if (char === '"' && current === "") {
      // A quote only opens a quoted field at the start of a field (RFC 4180)
      inQuotes = true
      i++
      continue
    }
    if (char === separator) {
      fields.push(current)
      current = ""
      i++
      continue
    }
    if (char === "\r" || char === "\n") {
      if (char === "\r" && text[i + 1] === "\n") i++
      fields.push(current)
      records.push(fields)
      fields = []
      current = ""
      i++
      continue
    }
    current += char
    i++
  }

  if (current !== "" || fields.length > 0) {
    fields.push(current)
    records.push(fields)
  }

  return records
}

// Plain CSV or TSV (pasted or from a file). Expects at least two columns:
// question, answer. Extra columns (tags, scheduling...) are ignored.
export function parseDelimited(raw: string, separator: string): ParseResult {
  const records = splitRecords(stripBom(raw), separator).filter(
    (record) => !(record.length === 1 && record[0].trim() === "")
  )
  const cards: ParsedCard[] = []
  let skipped = 0
  let start = 0

  if (records.length > 0 && looksLikeHeader(records[0])) {
    start = 1
  }

  for (let i = start; i < records.length; i++) {
    const question = (records[i][0] ?? "").trim()
    const answer = (records[i][1] ?? "").trim()
    if (!question || !answer) {
      skipped++
      continue
    }
    if (cards.length < MAX_IMPORT_CARDS) {
      cards.push({ question, answer })
    } else {
      skipped++
    }
  }

  const format = separator === "," ? "csv" : "tsv"
  return { cards, skipped, format }
}

// Entry point: detects the format and parses.
export function parseImportText(raw: string, fileName?: string): ParseResult {
  const text = stripBom(raw)
  if (text.startsWith("#separator:") || /^#html:/im.test(text)) {
    return parseAnkiExport(text)
  }
  const name = (fileName ?? "").toLowerCase()
  if (name.endsWith(".csv")) {
    return parseDelimited(text, ",")
  }
  const firstLine = text.split(/\r?\n/).find((line) => line.trim() !== "") ?? ""
  const separator = firstLine.includes("\t") ? "\t" : ","
  return parseDelimited(text, separator)
}

// ---------- Export ----------

function csvEscape(value: string): string {
  return /[",\r\n]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value
}

export function cardsToCsv(cards: ExportCard[], folderNames: Record<string, string>): string {
  const rows = cards.map((card) =>
    [
      csvEscape(card.question),
      csvEscape(card.answer),
      csvEscape(card.folder_id ? folderNames[card.folder_id] ?? "" : ""),
      String(card.leitner_box),
      card.next_review_at,
    ].join(",")
  )
  // BOM so Excel opens the file as UTF-8
  return "\uFEFFquestion,answer,folder,leitner_box,next_review_at\r\n" + rows.join("\r\n")
}

export function cardsToJson(cards: ExportCard[], folderNames: Record<string, string>): string {
  return JSON.stringify(
    {
      app: "QuizMe",
      exported_at: new Date().toISOString(),
      cards: cards.map((card) => ({
        question: card.question,
        answer: card.answer,
        folder: card.folder_id ? folderNames[card.folder_id] ?? null : null,
        leitner_box: card.leitner_box,
        next_review_at: card.next_review_at,
        review_count: card.review_count,
        correct_count: card.correct_count,
      })),
    },
    null,
    2
  )
}

export function downloadFile(content: string, fileName: string, mimeType: string): void {
  if (typeof document === "undefined") return
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
