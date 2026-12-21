// Chip maths for the table (plan 2.4). Pure: no React, no three.js. Tested in test/chips.test.ts.
// The 3D scene draws exactly what these return, so a pile on the felt always adds up to its label.

/** Chip values, largest first (art-direction §7: gold 5k, purple 1k, black 500, green 100, blue 25, red 5, white 1). */
export const CHIP_VALUES = [5000, 1000, 500, 100, 25, 5, 1] as const;

/**
 * Chips for an amount, as indexes into CHIP_VALUES (largest first). Always sums to `amount` exactly.
 * Starts from the fewest chips, then breaks the biggest chips into the next value down while the pile
 * has fewer than `minChips`, so 1,000 shows as a readable stack rather than one lonely chip. Breaking a
 * chip never overshoots `maxChips`, and nothing is ever dropped to meet a limit.
 */
export function chipBreakdown(amount: number, minChips = 6, maxChips = 40): number[] {
  const counts: number[] = CHIP_VALUES.map(() => 0);
  let left = Math.max(0, Math.floor(amount));
  for (let i = 0; i < CHIP_VALUES.length; i++) {
    counts[i] = Math.floor(left / CHIP_VALUES[i]);
    left -= counts[i] * CHIP_VALUES[i];
  }
  let total = counts.reduce((a, b) => a + b, 0);
  while (total < minChips) {
    // Break one of the biggest chips that can still be broken into smaller ones.
    const i = counts.findIndex((c, k) => c > 0 && k < CHIP_VALUES.length - 1);
    if (i === -1) break;
    const n = CHIP_VALUES[i] / CHIP_VALUES[i + 1];
    if (total - 1 + n > maxChips) break;
    counts[i] -= 1;
    counts[i + 1] += n;
    total += n - 1;
  }
  const out: number[] = [];
  counts.forEach((c, i) => {
    for (let k = 0; k < c; k++) out.push(i);
  });
  return out;
}

/** The value of a list of chips from chipBreakdown. */
export const chipsValue = (chips: number[]) => chips.reduce((a, i) => a + CHIP_VALUES[i], 0);

/**
 * Split the pot the table currently shows into piles for the main pot and each side pot. `shown` can
 * lag behind the server while chips are still flying in, or drop as pots are paid out; it is shared
 * out main pot first, so the piles always add up to exactly `shown`. Returns one pile when there are
 * no side pots.
 */
export function splitPot(shown: number, pots: readonly { amount: number }[]): number[] {
  if (pots.length <= 1) return [Math.max(0, shown)];
  let left = Math.max(0, shown);
  const out = pots.map((p) => {
    const take = Math.min(left, p.amount);
    left -= take;
    return take;
  });
  out[out.length - 1] += left; // anything beyond the server's pots (never expected) stays visible
  return out;
}
