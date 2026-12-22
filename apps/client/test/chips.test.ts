// Plan 2.4: the chips on the felt always add up to the exact amount, and side pots split exactly.
import { describe, expect, it } from "vitest";
import { CHIP_VALUES, chipBreakdown, chipsValue, splitPot } from "../src/shared/chips";

/** Small deterministic random generator, so failures are reproducible. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

describe("chipBreakdown", () => {
  it("always sums to the exact amount (20,000 random amounts up to 2,000,000)", () => {
    const r = rng(7);
    for (let i = 0; i < 20000; i++) {
      const amount = Math.floor(r() ** 3 * 2_000_000);
      expect(chipsValue(chipBreakdown(amount)), `amount ${amount}`).toBe(amount);
    }
  });

  it("is exact for every amount from 0 to 5,000", () => {
    for (let a = 0; a <= 5000; a++) expect(chipsValue(chipBreakdown(a))).toBe(a);
  });

  it("orders chips largest value first", () => {
    const chips = chipBreakdown(7_431);
    for (let i = 1; i < chips.length; i++) expect(chips[i]).toBeGreaterThanOrEqual(chips[i - 1]);
  });

  it("makes small round amounts readable: 1,000 is a stack, not one chip", () => {
    expect(chipBreakdown(1000).length).toBeGreaterThanOrEqual(6);
    expect(chipBreakdown(100).length).toBeGreaterThanOrEqual(4);
    expect(chipBreakdown(25)).toEqual([5, 5, 5, 5, 6, 6, 6, 6, 6]); // 4 reds + 5 whites (min 6 chips)
  });

  it("uses the fewest chips once the minimum is met", () => {
    // 5,000 can't stay one gold chip (min 6): 5 purples is the first exact break, then 1 purple → 2 blacks.
    expect(chipBreakdown(5000)).toEqual([1, 1, 1, 1, 2, 2]);
    expect(chipBreakdown(47)).toEqual([4, 5, 5, 5, 5, 6, 6]); // 25 + 4×5 + 2×1
  });

  it("never drops chips to meet a limit, even for huge amounts", () => {
    const big = 987_654;
    const chips = chipBreakdown(big, 6, 40);
    expect(chipsValue(chips)).toBe(big);
    expect(chips.length).toBeGreaterThan(40); // the limit only stops *breaking*, never truncates
  });

  it("returns nothing for zero or negative amounts", () => {
    expect(chipBreakdown(0)).toEqual([]);
    expect(chipBreakdown(-50)).toEqual([]);
  });

  it("covers every chip value", () => {
    expect(CHIP_VALUES).toEqual([5000, 1000, 500, 100, 25, 5, 1]);
  });
});

describe("splitPot", () => {
  const pots = [{ amount: 300 }, { amount: 120 }, { amount: 40 }];

  it("one pile when there are no side pots", () => {
    expect(splitPot(250, [{ amount: 250 }])).toEqual([250]);
    expect(splitPot(90, [])).toEqual([90]);
  });

  it("splits exactly when the table is in sync with the server", () => {
    expect(splitPot(460, pots)).toEqual([300, 120, 40]);
  });

  it("fills the main pot first while chips are still flying in", () => {
    expect(splitPot(350, pots)).toEqual([300, 50, 0]);
  });

  it("always adds up to what the table shows", () => {
    const r = rng(3);
    for (let i = 0; i < 2000; i++) {
      const shown = Math.floor(r() * 600);
      const piles = splitPot(shown, pots);
      expect(piles.reduce((a, b) => a + b, 0)).toBe(shown);
      for (const p of piles) expect(p).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("pot pile layout", () => {
  it("neighbouring pot piles never touch and stay within the board width", async () => {
    const { potPileGap, potPileColumns, potPileSpot, CHIP } = await import("../src/layout/layout");
    for (let n = 2; n <= 14; n++) {
      const width = potPileColumns(n) * CHIP.r * 2.08;
      expect(width, `n=${n}`).toBeLessThan(potPileGap(n));
      expect(Math.abs(potPileSpot(n - 1, n).x), `n=${n}`).toBeLessThanOrEqual(0.66);
    }
  });
});
