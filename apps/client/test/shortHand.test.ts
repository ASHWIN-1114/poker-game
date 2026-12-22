// Pod-sized hand names (shared/format.ts shortHand) for every evaluator name shape.
import { describe, expect, it } from "vitest";
import { evaluate } from "@poker/engine";
import { shortHand } from "../src/shared/format";

describe("shortHand", () => {
  it("shortens every hand category to fit a seat pod", () => {
    const cases: [string[], string][] = [
      [["As", "Kd", "9c", "7h", "2s"], "Ace-high"],
      [["Js", "Jd", "9c", "7h", "2s"], "Pair of Js"],
      [["Js", "Jd", "9c", "9h", "2s"], "Two Pair"],
      [["7s", "7d", "7c", "9h", "2s"], "Trips 7s"],
      [["5s", "6d", "7c", "8h", "9s"], "Straight"],
      [["2h", "6h", "9h", "Jh", "Kh"], "Flush"],
      [["Ts", "Td", "Tc", "9h", "9s"], "Full House"],
      [["Ks", "Kd", "Kc", "Kh", "2s"], "Quads Ks"],
      [["5h", "6h", "7h", "8h", "9h"], "Str. Flush"],
      [["Th", "Jh", "Qh", "Kh", "Ah"], "Royal Flush"],
    ];
    for (const [cards, want] of cases) {
      const s = shortHand(evaluate(cards).name);
      expect(s).toBe(want);
      expect(s.length).toBeLessThanOrEqual(11);
    }
  });
});
