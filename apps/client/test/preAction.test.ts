import { describe, expect, it } from "vitest";
import { preActionsFor, resolvePreAction } from "../src/shared/preAction";
import { rupees } from "../src/shared/format";

describe("pre-moves", () => {
  it("Check never folds or calls: a bet hands the decision back to you", () => {
    expect(resolvePreAction("check", true)).toEqual({ type: "check" });
    expect(resolvePreAction("check", false)).toBeNull();
  });
  it("Fold only folds; Call any calls, or checks when there is nothing to call", () => {
    expect(resolvePreAction("fold", true)).toEqual({ type: "fold" });
    expect(resolvePreAction("fold", false)).toEqual({ type: "fold" });
    expect(resolvePreAction("callAny", false)).toEqual({ type: "call" });
    expect(resolvePreAction("callAny", true)).toEqual({ type: "check" });
  });
  it("Check is not offered when there is something to call (small blind before the flop)", () => {
    expect(preActionsFor(5)).toEqual(["fold", "callAny"]);
    expect(preActionsFor(0)).toEqual(["fold", "check", "callAny"]);
  });
});

describe("rupees in the ledger", () => {
  it("uses the host's rate, Indian grouping, and paise only when needed", () => {
    expect(rupees(1500, 1000)).toBe("₹1,500");
    expect(rupees(250000, 1000)).toBe("₹2,50,000");
    expect(rupees(1255, 100)).toBe("₹125.50");
    expect(rupees(-500, 1000)).toBe("−₹500");
  });
});
