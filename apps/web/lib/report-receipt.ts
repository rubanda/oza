import { formatRwf } from "@/lib/money"
import type { ReportTotals } from "@/lib/report"

export type ReceiptRow = {
  label: string
  value: string
  emphasis?: "normal" | "muted" | "strong"
}

export type ReceiptModel = {
  carWashName: string
  subtitle: string
  periodLabel: string
  revenueRows: ReceiptRow[]
  summaryRows: ReceiptRow[]
  netProfit: { label: string; value: string } | null
  filenameBase: string
}

export type ReceiptModelInput = {
  carWashName: string
  periodLabel: string
  from: string
  to: string
  isOwner: boolean
  isSingleDay: boolean
  showGrossAndPayouts?: boolean
  totals: Pick<
    ReportTotals,
    | "cars"
    | "gross"
    | "workerEarnings"
    | "pendingRemittances"
    | "unpaidCounter"
    | "ownerCollected"
    | "expenses"
    | "netOwnerProfit"
  >
}

function formatDeduction(amount: number) {
  return amount > 0 ? `−${formatRwf(amount)}` : formatRwf(0)
}

function slugifyName(name: string) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "oza"
  )
}

export function buildReceiptModel(input: ReceiptModelInput): ReceiptModel {
  const showGrossAndPayouts =
    !input.isOwner || (input.showGrossAndPayouts ?? true)
  const uncollected =
    input.totals.pendingRemittances + input.totals.unpaidCounter
  const revenueRows: ReceiptRow[] = [
    { label: "Cars", value: String(input.totals.cars), emphasis: "strong" },
    ...(showGrossAndPayouts
      ? [
          {
            label: "Gross",
            value: formatRwf(input.totals.gross),
            emphasis: "normal" as const,
          },
          {
            label: "Worker payouts",
            value: formatDeduction(input.totals.workerEarnings),
            emphasis: "muted" as const,
          },
        ]
      : []),
    ...(input.isOwner && uncollected > 0
      ? [
          {
            label: "Pending",
            value: showGrossAndPayouts
              ? formatDeduction(uncollected)
              : formatRwf(uncollected),
            emphasis: "muted" as const,
          },
        ]
      : []),
  ]

  const summaryRows: ReceiptRow[] = input.isOwner
    ? [
        {
          label: "Owner's cut collected",
          value: formatRwf(input.totals.ownerCollected),
          emphasis: "strong",
        },
        {
          label: "Operating expense",
          value: formatDeduction(input.totals.expenses),
          emphasis: "muted",
        },
      ]
    : [
        {
          label: "Operating expense",
          value: formatDeduction(input.totals.expenses),
          emphasis: "muted",
        },
      ]

  const datePart = input.isSingleDay
    ? input.from
    : `${input.from}-to-${input.to}`

  return {
    carWashName: input.carWashName,
    subtitle: input.isSingleDay ? "DAILY CLOSE REPORT" : "PERIOD REPORT",
    periodLabel: input.periodLabel,
    revenueRows,
    summaryRows,
    netProfit: input.isOwner
      ? { label: "Net profit", value: formatRwf(input.totals.netOwnerProfit) }
      : null,
    filenameBase: `oza-receipt-${slugifyName(input.carWashName)}-${datePart}`,
  }
}

export function buildPdfFromJpegBytes(
  jpegBytes: Uint8Array,
  pixelWidth: number,
  pixelHeight: number
): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder()
  const pageWidth = 300
  const pageHeight = Math.max(
    1,
    Math.round((pixelHeight / Math.max(1, pixelWidth)) * pageWidth)
  )

  const parts: Uint8Array[] = []
  const offsets: number[] = [0]
  let currentOffset = 0

  const pushBytes = (bytes: Uint8Array) => {
    parts.push(bytes)
    currentOffset += bytes.byteLength
  }

  const pushText = (text: string) => {
    pushBytes(encoder.encode(text))
  }

  const pushObject = (id: number, body: string) => {
    offsets[id] = currentOffset
    pushText(`${id} 0 obj\n${body}\nendobj\n`)
  }

  // PDF 1.4 header + binary comment marker
  pushText("%PDF-1.4\n")
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]))

  pushObject(1, "<< /Type /Catalog /Pages 2 0 R >>")
  pushObject(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>")
  pushObject(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`
  )

  // Image XObject wrapping raw JPEG bytes
  offsets[4] = currentOffset
  pushText(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.byteLength} >>\nstream\n`
  )
  pushBytes(jpegBytes)
  pushText("\nendstream\nendobj\n")

  const contentStream = `q\n${pageWidth} 0 0 ${pageHeight} 0 0 cm\n/Im0 Do\nQ\n`
  pushObject(
    5,
    `<< /Length ${encoder.encode(contentStream).byteLength} >>\nstream\n${contentStream}endstream`
  )

  const xrefOffset = currentOffset
  pushText("xref\n0 6\n")
  pushText("0000000000 65535 f \n")
  for (let id = 1; id <= 5; id += 1) {
    const offset = String(offsets[id] ?? 0).padStart(10, "0")
    pushText(`${offset} 00000 n \n`)
  }

  pushText(
    `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  )

  const buffer = new ArrayBuffer(currentOffset)
  const output = new Uint8Array(buffer)
  let writeOffset = 0
  for (const part of parts) {
    output.set(part, writeOffset)
    writeOffset += part.byteLength
  }
  return output
}

function loadLogoImage(src = "/logo.png"): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === "undefined") {
      resolve(null)
      return
    }
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: "image/png" | "image/jpeg",
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob)
        } else {
          reject(new Error("Could not export receipt image."))
        }
      },
      type,
      quality
    )
  })
}

const FALLBACK_SANS =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
const FALLBACK_MONO =
  "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"

function resolveCanvasFonts(): { sans: string; mono: string } {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { sans: FALLBACK_SANS, mono: FALLBACK_MONO }
  }
  const computedSans = window.getComputedStyle(document.body).fontFamily.trim()
  const computedMono = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue("--font-mono")
    .trim()
  return {
    sans: computedSans ? `${computedSans}, ${FALLBACK_SANS}` : FALLBACK_SANS,
    mono: computedMono ? `${computedMono}, ${FALLBACK_MONO}` : FALLBACK_MONO,
  }
}

async function waitForFonts(): Promise<void> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await document.fonts.ready
    } catch {
      // Fall back to whatever fonts are currently available.
    }
  }
}

function truncateToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  const ellipsis = "…"
  let candidate = text
  while (candidate.length > 1) {
    candidate = candidate.slice(0, -1).trimEnd()
    if (ctx.measureText(`${candidate}${ellipsis}`).width <= maxWidth) {
      return `${candidate}${ellipsis}`
    }
  }
  return ellipsis
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return [""]

  const lines: string[] = []
  let current = ""

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i]!
    const candidate = current ? `${current} ${word}` : word

    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
      continue
    }

    if (current) {
      lines.push(current)
      current = word
    } else {
      lines.push(truncateToWidth(ctx, word, maxWidth))
      current = ""
    }

    if (lines.length === maxLines) {
      const last = lines[maxLines - 1]!
      const remaining = [last, current, ...words.slice(i + 1)]
        .filter(Boolean)
        .join(" ")
      lines[maxLines - 1] = truncateToWidth(ctx, remaining, maxWidth)
      return lines
    }
  }

  if (current) {
    if (lines.length === maxLines) {
      const last = lines[maxLines - 1]!
      lines[maxLines - 1] = truncateToWidth(ctx, `${last} ${current}`, maxWidth)
    } else {
      lines.push(truncateToWidth(ctx, current, maxWidth))
    }
  }

  return lines.length > 0 ? lines : [""]
}

export function renderReceiptCanvas(
  model: ReceiptModel,
  logoImage: HTMLImageElement | null
): HTMLCanvasElement {
  const fonts = resolveCanvasFonts()
  const scale = 3
  const width = 400
  const outerMargin = 24
  const cardPadding = 24
  const cardWidth = width - outerMargin * 2
  const innerLeft = outerMargin + cardPadding
  const innerRight = outerMargin + cardWidth - cardPadding
  const innerWidth = innerRight - innerLeft
  const rowHeight = 24
  const sectionPadY = 14
  const nameLineHeight = 18

  const measureCanvas = document.createElement("canvas")
  const measureCtx = measureCanvas.getContext("2d")
  let carWashLines = [model.carWashName]
  if (measureCtx) {
    measureCtx.font = `600 14px ${fonts.sans}`
    carWashLines = wrapCanvasLines(measureCtx, model.carWashName, innerWidth, 2)
  }

  const extraNameHeight = Math.max(0, carWashLines.length - 1) * nameLineHeight
  const headerHeight = 90 + extraNameHeight
  const revenueHeight = sectionPadY * 2 + model.revenueRows.length * rowHeight
  const summaryHeight = sectionPadY * 2 + model.summaryRows.length * rowHeight
  const netHeight = model.netProfit ? 58 : 0
  const footerHeight = 40

  const cardHeight =
    cardPadding +
    headerHeight +
    revenueHeight +
    summaryHeight +
    netHeight +
    footerHeight +
    cardPadding
  const height = outerMargin * 2 + cardHeight

  const canvas = document.createElement("canvas")
  canvas.width = width * scale
  canvas.height = height * scale

  const ctx = canvas.getContext("2d")
  if (!ctx) {
    throw new Error("Canvas context unavailable.")
  }

  ctx.scale(scale, scale)

  // Background well
  ctx.fillStyle = "#f4f5f6"
  ctx.fillRect(0, 0, width, height)

  // White thermal receipt paper
  ctx.fillStyle = "#ffffff"
  ctx.fillRect(outerMargin, outerMargin, cardWidth, cardHeight)
  ctx.strokeStyle = "rgba(0, 0, 0, 0.12)"
  ctx.lineWidth = 1
  ctx.strokeRect(
    outerMargin + 0.5,
    outerMargin + 0.5,
    cardWidth - 1,
    cardHeight - 1
  )

  const drawDivider = (y: number) => {
    ctx.save()
    ctx.beginPath()
    ctx.setLineDash([4, 4])
    ctx.strokeStyle = "rgba(0, 0, 0, 0.22)"
    ctx.lineWidth = 1
    ctx.moveTo(innerLeft, y + 0.5)
    ctx.lineTo(innerRight, y + 0.5)
    ctx.stroke()
    ctx.restore()
  }

  const drawRows = (rows: ReceiptRow[], startY: number) => {
    let y = startY + sectionPadY + 14
    for (const row of rows) {
      ctx.font =
        row.emphasis === "strong"
          ? `600 12px ${fonts.mono}`
          : `400 12px ${fonts.mono}`
      ctx.fillStyle =
        row.emphasis === "muted"
          ? "#525252"
          : row.emphasis === "strong"
            ? "#000000"
            : "#171717"

      ctx.textAlign = "left"
      ctx.fillText(row.label, innerLeft, y, innerWidth * 0.52)

      ctx.textAlign = "right"
      ctx.fillText(row.value, innerRight, y, innerWidth * 0.48)
      y += rowHeight
    }
  }

  // Header
  let cursorY = outerMargin + cardPadding
  const centerX = width / 2

  if (logoImage && logoImage.naturalWidth > 0 && logoImage.naturalHeight > 0) {
    const logoHeight = 22
    const logoWidth =
      (logoImage.naturalWidth / logoImage.naturalHeight) * logoHeight
    ctx.drawImage(
      logoImage,
      centerX - logoWidth / 2,
      cursorY + 2,
      logoWidth,
      logoHeight
    )
  } else {
    ctx.font = `700 20px ${fonts.sans}`
    ctx.fillStyle = "#000000"
    ctx.textAlign = "center"
    ctx.fillText("Oza", centerX, cursorY + 20)
  }

  ctx.textAlign = "center"
  ctx.font = `600 14px ${fonts.sans}`
  ctx.fillStyle = "#000000"
  carWashLines.forEach((line, index) => {
    ctx.fillText(line, centerX, cursorY + 46 + index * nameLineHeight, innerWidth)
  })

  ctx.font = `500 10px ${fonts.mono}`
  ctx.fillStyle = "#5c5c5c"
  ctx.fillText(model.subtitle, centerX, cursorY + 64 + extraNameHeight, innerWidth)

  ctx.font = `400 10px ${fonts.mono}`
  ctx.fillStyle = "#737373"
  ctx.fillText(
    model.periodLabel,
    centerX,
    cursorY + 79 + extraNameHeight,
    innerWidth
  )

  cursorY += headerHeight
  drawDivider(cursorY)

  // Revenue rows
  drawRows(model.revenueRows, cursorY)
  cursorY += revenueHeight
  drawDivider(cursorY)

  // Summary rows
  drawRows(model.summaryRows, cursorY)
  cursorY += summaryHeight

  // Net profit highlight (owner only)
  if (model.netProfit) {
    drawDivider(cursorY)
    const netBaseline = cursorY + 36
    ctx.textAlign = "left"
    ctx.font = `700 12px ${fonts.mono}`
    ctx.fillStyle = "#000000"
    ctx.fillText(
      model.netProfit.label.toUpperCase(),
      innerLeft,
      netBaseline,
      innerWidth * 0.42
    )

    ctx.textAlign = "right"
    ctx.font = `700 20px ${fonts.mono}`
    ctx.fillStyle = "#000000"
    ctx.fillText(model.netProfit.value, innerRight, netBaseline, innerWidth * 0.58)
    cursorY += netHeight
  }

  drawDivider(cursorY)

  // Footer
  const footerBaseline = cursorY + 26
  ctx.font = `400 10px ${fonts.mono}`
  ctx.fillStyle = "#737373"
  ctx.textAlign = "left"
  ctx.fillText("Oza · Kigali", innerLeft, footerBaseline, innerWidth * 0.48)
  ctx.textAlign = "right"
  ctx.fillText("All amounts in RWF", innerRight, footerBaseline, innerWidth * 0.52)

  return canvas
}

export async function createReceiptPngBlob(model: ReceiptModel): Promise<Blob> {
  const [logoImage] = await Promise.all([loadLogoImage(), waitForFonts()])
  const canvas = renderReceiptCanvas(model, logoImage)
  return canvasToBlob(canvas, "image/png")
}

export async function createReceiptPdfBlob(model: ReceiptModel): Promise<Blob> {
  const [logoImage] = await Promise.all([loadLogoImage(), waitForFonts()])
  const canvas = renderReceiptCanvas(model, logoImage)
  const jpegBlob = await canvasToBlob(canvas, "image/jpeg", 0.95)
  const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer())
  const pdfBytes = buildPdfFromJpegBytes(jpegBytes, canvas.width, canvas.height)
  return new Blob([pdfBytes], { type: "application/pdf" })
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function shareOrDownloadFile(
  blob: Blob,
  filename: string,
  title: string
): Promise<"shared" | "downloaded" | "cancelled"> {
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    typeof File !== "undefined"
  ) {
    const file = new File([blob], filename, { type: blob.type })
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title })
        return "shared"
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return "cancelled"
        }
      }
    }
  }

  downloadBlob(blob, filename)
  return "downloaded"
}
