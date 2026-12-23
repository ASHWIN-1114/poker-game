import { describe, expect, it } from "vitest";
import { nextHint, type HintFacts, type HintId } from "../src/shared/hints";

const base: HintFacts = { myTurn: false, seated: true, handLive: true, freeSeat: true, handsPlayed: 0 };
const none = new Set<HintId>();

describe("first-time hints", () => {
  it("your first turn shows the keys, once", () => {
    expect(nextHint({ ...base, myTurn: true }, none)).toBe("turn");
    expect(nextHint({ ...base, myTurn: true }, new Set<HintId>(["turn"]))).toBeNull();
  });
  it("a watcher with a free seat learns how to join; a full table or the waiting room says nothing", () => {
    expect(nextHint({ ...base, seated: false }, none)).toBe("watch");
    expect(nextHint({ ...base, seated: false, freeSeat: false }, none)).toBeNull();
    expect(nextHint({ ...base, seated: false, handLive: false }, none)).toBeNull();
  });
  it("chat waits until a hand is done and never interrupts a turn", () => {
    expect(nextHint(base, none)).toBeNull();
    expect(nextHint({ ...base, handsPlayed: 1 }, none)).toBe("chat");
    expect(nextHint({ ...base, handsPlayed: 1, myTurn: true }, new Set<HintId>(["turn"]))).toBeNull();
  });
});
