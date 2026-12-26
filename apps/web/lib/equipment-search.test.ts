import { describe, expect, it } from "vitest"

import { equipmentMatchesQuery } from "@/lib/equipment"

const generator = {
  name: "Generator",
  note: "Fuel leak",
  status: "OUT_OF_SERVICE" as const,
  history: [{ note: "Won't start" }],
}

describe("equipment search", () => {
  it("matches name, current note, history, and status", () => {
    expect(equipmentMatchesQuery(generator, "gen")).toBe(true)
    expect(equipmentMatchesQuery(generator, "fuel")).toBe(true)
    expect(equipmentMatchesQuery(generator, "won't")).toBe(true)
    expect(equipmentMatchesQuery(generator, "out of service")).toBe(true)
    expect(equipmentMatchesQuery(generator, "vacuum")).toBe(false)
  })

  it("returns every item when the query is empty", () => {
    expect(equipmentMatchesQuery(generator, "  ")).toBe(true)
  })
})
