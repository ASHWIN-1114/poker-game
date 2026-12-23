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

describe("handLabel", () => {
  it("names every hand properly, with what makes it in brackets", async () => {
    const { handLabel } = await import("../src/shared/format");
    const { liveHand } = await import("../src/shared/handStrength");
    const cases: [string[], string][] = [
      [["As", "Kd", "9c", "7h", "2s"], "High card (A)"],
      [["Js", "Jd", "9c", "7h", "2s"], "Pair (Js)"],
      [["Qs", "Qd", "6c", "6h", "2s"], "Two pair (Qs, 6s)"],
      [["7s", "7d", "7c", "9h", "2s"], "Three of a kind (7s)"],
      [["5s", "6d", "7c", "8h", "9s"], "Straight (9 high)"],
      [["2h", "6h", "9h", "Jh", "Kh"], "Flush (K high)"],
      [["Ts", "Td", "Tc", "9h", "9s"], "Full house (10s over 9s)"],
      [["Ks", "Kd", "Kc", "Kh", "2s"], "Four of a kind (Ks)"],
      [["5h", "6h", "7h", "8h", "9h"], "Straight flush (9 high)"],
      [["Th", "Jh", "Qh", "Kh", "Ah"], "Royal flush"],
    ];
    for (const [cards, want] of cases) expect(handLabel(evaluate(cards).name)).toBe(want);
    // Before the flop, from your two cards alone.
    expect(handLabel(liveHand(["Kd", "4c"], [])!)).toBe("High card (K)");
    expect(handLabel(liveHand(["8d", "8c"], [])!)).toBe("Pair (8s)");
  });
});
