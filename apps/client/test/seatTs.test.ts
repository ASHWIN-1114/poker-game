// Seat placement round the rail (layout/layout.ts seatTs): seated players spread evenly.
import { describe, expect, it } from "vitest";
import { seatTs } from "../src/layout/layout";

const occ = (count: number, seats: number[]) => Array.from({ length: count }, (_, i) => seats.includes(i));
/** Gap from each taken seat to the next taken one, going round. */
const gaps = (ts: number[], seats: number[]) => {
  const t = seats.map((s) => ts[s]).sort((a, b) => a - b);
  return t.map((x, i) => (i + 1 < t.length ? t[i + 1] - x : 1 + t[0] - x));
};

describe("seatTs", () => {
  it("without seated players every seat is evenly spaced from the anchor", () => {
    expect(seatTs(4, 1)).toEqual([0.75, 0, 0.25, 0.5]);
    expect(seatTs(4, 1, occ(4, []))).toEqual([0.75, 0, 0.25, 0.5]);
  });

  it("spreads seated players evenly, whatever seats they took", () => {
    for (const [count, seats, anchor] of [[9, [0, 1, 2, 3, 4, 5], 0], [9, [0, 1, 2], 1], [12, [0, 3, 4, 5, 6, 7, 11], 4], [9, [2, 7], 2]] as const) {
      const ts = seatTs(count, anchor, occ(count, [...seats]));
      for (const g of gaps(ts, [...seats])) expect(g).toBeCloseTo(1 / seats.length, 9);
    }
  });

  it("keeps you (the anchor) at the bottom when you're seated", () => {
    expect(seatTs(9, 4, occ(9, [1, 4, 6]))[4]).toBe(0);
  });

  it("puts seated players either side of the bottom when the anchor is empty (spectators)", () => {
    const ts = seatTs(9, 0, occ(9, [3, 6]));
    expect([ts[3], ts[6]].sort()).toEqual([0.25, 0.75]);
  });

  it("keeps ring order: every seat stays strictly between its neighbours, all in 0–1", () => {
    for (const anchor of [0, 3, 8]) {
      const count = 9;
      const ts = seatTs(count, anchor, occ(count, [0, 1, 5]));
      const order = Array.from({ length: count }, (_, k) => ts[(anchor + k) % count]);
      // Unwrap from the anchor's position so the sequence should increase.
      const base = order[0];
      const unwrapped = order.map((t) => (t - base + 1) % 1);
      for (let k = 1; k < count; k++) expect(unwrapped[k]).toBeGreaterThan(unwrapped[k - 1]);
      for (const t of ts) {
        expect(t).toBeGreaterThanOrEqual(0);
        expect(t).toBeLessThan(1);
      }
    }
  });
});
