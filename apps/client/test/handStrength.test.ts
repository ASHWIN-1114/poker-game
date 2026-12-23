// The live "what you hold now" label (shared/handStrength.ts).
import { describe, expect, it } from "vitest";
import { liveHand } from "../src/shared/handStrength";
import { shortHand } from "../src/shared/format";

describe("liveHand", () => {
  it("names your hand before the flop: a pocket pair or the high card", () => {
    expect(liveHand(["Js", "Jd"], [])).toBe("Pair of Jacks");
    expect(liveHand(["2c", "Kd"], [])).toBe("King-high");
    expect(shortHand(liveHand(["Js", "Jd"], [])!)).toBe("Pair of Js");
  });
  it("uses the board once there are five cards or more", () => {
    expect(shortHand(liveHand(["Ah", "9h"], ["2h", "6h", "Kh"])!)).toBe("Flush");
    expect(shortHand(liveHand(["As", "9c"], ["9d", "Ad", "3s", "4h"])!)).toBe("Two Pair");
    expect(shortHand(liveHand(["7s", "7c"], ["7d", "Ad", "3s", "4h", "Kc"])!)).toBe("Trips 7s");
  });
  it("is null without your two cards", () => {
    expect(liveHand(null, ["2h", "6h", "Kh"])).toBeNull();
  });
});
