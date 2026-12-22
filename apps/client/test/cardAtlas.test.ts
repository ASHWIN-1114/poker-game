// Card atlas layout and the 4-colour deck option (S4).
import { describe, expect, it } from "vitest";
import { ATLAS_COLS, ATLAS_ROWS, BACK_CELL, cardCell, suitColor } from "../src/scene/table/cardAtlas";
import { SUIT_COLORS } from "../src/scene/theme";

describe("card atlas", () => {
  it("maps all 52 cards to distinct cells, with the back after them, inside the grid", () => {
    const cells = new Set<number>();
    for (const s of "shdc") for (const r of "23456789TJQKA") cells.add(cardCell(r + s));
    expect(cells.size).toBe(52);
    expect(Math.min(...cells)).toBe(0);
    expect(Math.max(...cells)).toBe(51);
    expect(BACK_CELL).toBe(52);
    expect(BACK_CELL).toBeLessThan(ATLAS_COLS * ATLAS_ROWS);
  });

  it("2-colour deck: hearts and diamonds red, spades and clubs black", () => {
    expect(["h", "d"].map((s) => suitColor(s, false))).toEqual([SUIT_COLORS.red, SUIT_COLORS.red]);
    expect(["s", "c"].map((s) => suitColor(s, false))).toEqual([SUIT_COLORS.black, SUIT_COLORS.black]);
  });

  it("4-colour deck: every suit has its own colour (diamonds blue, clubs green)", () => {
    const four = ["s", "h", "d", "c"].map((s) => suitColor(s, true));
    expect(new Set(four).size).toBe(4);
    expect(suitColor("d", true)).toBe(SUIT_COLORS.blue);
    expect(suitColor("c", true)).toBe(SUIT_COLORS.green);
  });
});
