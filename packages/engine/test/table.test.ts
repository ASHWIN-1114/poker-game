import { describe, expect, it } from "vitest";
import { dealtInSeats, nextButton } from "../src/table";
import { cryptoRandomInt, freshShuffledDeck } from "../src/cards";

describe("moving the button", () => {
  it("first hand: lowest dealt-in seat", () => {
    expect(nextButton(-1, [2, 5, 9])).toBe(2);
  });
  it("moves clockwise to the next dealt-in seat", () => {
    expect(nextButton(2, [2, 5, 9])).toBe(5);
    expect(nextButton(9, [2, 5, 9])).toBe(2);
  });
  it("skips a player who busted after the button", () => {
    // seats 0,2,5; button on 2; seat 5 busts → button goes to 0
    expect(nextButton(2, [0, 2])).toBe(0);
  });
  it("when the button player leaves, the button moves on from their old seat", () => {
    expect(nextButton(2, [0, 5])).toBe(5);
  });
  it("going from three players to heads-up keeps rotating", () => {
    expect(nextButton(5, [2, 9])).toBe(9);
  });
  it("sitting-out and busted players are not dealt in", () => {
    expect(
      dealtInSeats([
        { seat: 3, stack: 100, sittingOut: false },
        { seat: 1, stack: 0, sittingOut: false },
        { seat: 7, stack: 50, sittingOut: true },
        { seat: 0, stack: 10, sittingOut: false },
      ]),
    ).toEqual([0, 3]);
  });
});

describe("secure shuffle", () => {
  it("random ints stay in range", () => {
    for (let i = 0; i < 2000; i++) {
      const v = cryptoRandomInt(52);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(52);
    }
  });
  it("a shuffled deck is a permutation of 52 cards", () => {
    const d = freshShuffledDeck();
    expect(new Set(d).size).toBe(52);
  });
  it("is not obviously biased (each card appears on top roughly evenly)", () => {
    const counts = new Map<string, number>();
    const N = 26000;
    for (let i = 0; i < N; i++) {
      const top = freshShuffledDeck()[0];
      counts.set(top, (counts.get(top) ?? 0) + 1);
    }
    for (const n of counts.values()) {
      expect(n).toBeGreaterThan(N / 52 * 0.7);
      expect(n).toBeLessThan(N / 52 * 1.3);
    }
  });
});
