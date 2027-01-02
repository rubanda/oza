import { describe, expect, it } from "vitest"

import { buildPdfFromJpegBytes, buildReceiptModel } from "./report-receipt"

describe("buildReceiptModel", () => {
  const baseTotals = {
    cars: 10,
    gross: 60000,
    workerEarnings: 23500,
    pendingRemittances: 0,
    unpaidCounter: 0,
    ownerCollected: 36500,
    expenses: 1000,
    netOwnerProfit: 35500,
  }

  it("builds owner receipt rows without Pending when everything is collected", () => {
    const model = buildReceiptModel({
      carWashName: "KOBWA",
      periodLabel: "Tue, Dec 29",
      from: "2026-12-29",
      to: "2026-12-29",
      isOwner: true,
      isSingleDay: true,
      totals: baseTotals,
    })

    expect(model.subtitle).toBe("DAILY CLOSE REPORT")
    expect(model.filenameBase).toBe("oza-receipt-kobwa-2026-12-29")
    expect(model.revenueRows).toEqual([
      { label: "Cars", value: "10", emphasis: "strong" },
      { label: "Gross", value: "60,000 RWF", emphasis: "normal" },
      { label: "Worker payouts", value: "−23,500 RWF", emphasis: "muted" },
    ])
    expect(model.summaryRows).toEqual([
      { label: "Owner's cut collected", value: "36,500 RWF", emphasis: "strong" },
      { label: "Operating expense", value: "−1,000 RWF", emphasis: "muted" },
    ])
    expect(model.netProfit).toEqual({
      label: "Net profit",
      value: "35,500 RWF",
    })
  })

  it("includes Pending row for owners when remittances or counter payments are uncollected", () => {
    const model = buildReceiptModel({
      carWashName: "Oza Pilot Kigali",
      periodLabel: "23 Dec 2026 – 29 Dec 2026",
      from: "2026-12-23",
      to: "2026-12-29",
      isOwner: true,
      isSingleDay: false,
      totals: {
        ...baseTotals,
        pendingRemittances: 4000,
        unpaidCounter: 2500,
        ownerCollected: 30000,
        netOwnerProfit: 29000,
      },
    })

    expect(model.subtitle).toBe("PERIOD REPORT")
    expect(model.filenameBase).toBe(
      "oza-receipt-oza-pilot-kigali-2026-12-23-to-2026-12-29"
    )
    expect(model.revenueRows).toContainEqual({
      label: "Pending",
      value: "−6,500 RWF",
      emphasis: "muted",
    })
    expect(model.summaryRows[0]).toEqual({
      label: "Owner's cut collected",
      value: "30,000 RWF",
      emphasis: "strong",
    })
  })

  it("omits Pending, Owner's cut collected, and Net profit for managers", () => {
    const model = buildReceiptModel({
      carWashName: "KOBWA",
      periodLabel: "Tue, Dec 29",
      from: "2026-12-29",
      to: "2026-12-29",
      isOwner: false,
      isSingleDay: true,
      totals: {
        ...baseTotals,
        pendingRemittances: 5000,
        expenses: 0,
      },
    })

    expect(model.revenueRows).toEqual([
      { label: "Cars", value: "10", emphasis: "strong" },
      { label: "Gross", value: "60,000 RWF", emphasis: "normal" },
      { label: "Worker payouts", value: "−23,500 RWF", emphasis: "muted" },
    ])
    expect(model.summaryRows).toEqual([
      { label: "Operating expense", value: "0 RWF", emphasis: "muted" },
    ])
    expect(model.netProfit).toBeNull()
  })

  it("hides Gross and Worker payouts for owners when showGrossAndPayouts is false", () => {
    const model = buildReceiptModel({
      carWashName: "KOBWA",
      periodLabel: "Tue, Dec 29",
      from: "2026-12-29",
      to: "2026-12-29",
      isOwner: true,
      isSingleDay: true,
      showGrossAndPayouts: false,
      totals: baseTotals,
    })

    expect(model.revenueRows).toEqual([
      { label: "Cars", value: "10", emphasis: "strong" },
    ])
    expect(model.summaryRows).toEqual([
      { label: "Total income", value: "36,500 RWF", emphasis: "strong" },
      { label: "Total expense", value: "−1,000 RWF", emphasis: "muted" },
    ])
    expect(model.netProfit).toEqual({
      label: "Net profit",
      value: "35,500 RWF",
    })
  })

  it("formats Pending positively for owners when Gross and Worker payouts are hidden", () => {
    const model = buildReceiptModel({
      carWashName: "Oza Pilot Kigali",
      periodLabel: "23 Dec 2026 – 29 Dec 2026",
      from: "2026-12-23",
      to: "2026-12-29",
      isOwner: true,
      isSingleDay: false,
      showGrossAndPayouts: false,
      totals: {
        ...baseTotals,
        pendingRemittances: 4000,
        unpaidCounter: 2500,
        ownerCollected: 30000,
        netOwnerProfit: 29000,
      },
    })

    expect(model.revenueRows).toEqual([
      { label: "Cars", value: "10", emphasis: "strong" },
      { label: "Pending", value: "6,500 RWF", emphasis: "muted" },
    ])
    expect(model.summaryRows).toEqual([
      { label: "Total income", value: "30,000 RWF", emphasis: "strong" },
      { label: "Total expense", value: "−1,000 RWF", emphasis: "muted" },
    ])
    expect(model.netProfit).toEqual({
      label: "Net profit",
      value: "29,000 RWF",
    })
  })

  it("still shows Gross and Worker payouts for managers even when showGrossAndPayouts is false", () => {
    const model = buildReceiptModel({
      carWashName: "KOBWA",
      periodLabel: "Tue, Dec 29",
      from: "2026-12-29",
      to: "2026-12-29",
      isOwner: false,
      isSingleDay: true,
      showGrossAndPayouts: false,
      totals: baseTotals,
    })

    expect(model.revenueRows).toEqual([
      { label: "Cars", value: "10", emphasis: "strong" },
      { label: "Gross", value: "60,000 RWF", emphasis: "normal" },
      { label: "Worker payouts", value: "−23,500 RWF", emphasis: "muted" },
    ])
    expect(model.summaryRows).toEqual([
      { label: "Total expense", value: "−1,000 RWF", emphasis: "muted" },
    ])
    expect(model.netProfit).toBeNull()
  })
})

describe("buildPdfFromJpegBytes", () => {
  it("builds a valid single-page PDF 1.4 embedding the JPEG bytes with accurate xref offsets", () => {
    const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9])
    const pdfBytes = buildPdfFromJpegBytes(fakeJpeg, 1200, 1600)
    const pdfText = new TextDecoder("latin1").decode(pdfBytes)

    expect(pdfText.startsWith("%PDF-1.4\n")).toBe(true)
    expect(pdfText).toContain("/MediaBox [0 0 300 400]")
    expect(pdfText).toContain("/Width 1200 /Height 1600")
    expect(pdfText).toContain("/Filter /DCTDecode /Length 8")
    expect(pdfText.endsWith("%%EOF\n")).toBe(true)

    // Verify embedded binary bytes match
    const marker = new TextEncoder().encode("stream\n")
    let streamStart = -1
    for (let i = 0; i <= pdfBytes.length - marker.length; i += 1) {
      let match = true
      for (let j = 0; j < marker.length; j += 1) {
        if (pdfBytes[i + j] !== marker[j]) {
          match = false
          break
        }
      }
      if (match) {
        streamStart = i + marker.length
        break
      }
    }
    expect(streamStart).toBeGreaterThan(0)
    expect(pdfBytes.slice(streamStart, streamStart + fakeJpeg.length)).toEqual(
      fakeJpeg
    )

    // Verify every xref offset points directly to its corresponding object header
    const xrefMatch = pdfText.match(/xref\n0 6\n([\s\S]*?)trailer/)
    expect(xrefMatch).not.toBeNull()
    const entries = xrefMatch![1]!.trim().split("\n")
    expect(entries).toHaveLength(6)
    expect(entries[0]).toBe("0000000000 65535 f ")
    for (let id = 1; id <= 5; id += 1) {
      const offset = Number.parseInt(entries[id]!.slice(0, 10), 10)
      expect(pdfText.slice(offset, offset + 7)).toBe(`${id} 0 obj`)
    }
  })
})
