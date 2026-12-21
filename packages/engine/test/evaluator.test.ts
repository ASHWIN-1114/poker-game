import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { evaluate, CATEGORY, winners } from "../src/evaluator";
import { fullDeck } from "../src/cards";

const h = (s: string) => evaluate(s.split(" "));
const beats = (a: string, b: string) => expect(h(a).score).toBeGreaterThan(h(b).score);
const ties = (a: string, b: string) => expect(h(a).score).toBe(h(b).score);

describe("categories", () => {
  it.each([
    ["As Ks Qs Js Ts", CATEGORY.STRAIGHT_FLUSH, "Royal Flush"],
    ["9h 8h 7h 6h 5h", CATEGORY.STRAIGHT_FLUSH, "Straight Flush, Nine-high"],
    ["5d 4d 3d 2d Ad", CATEGORY.STRAIGHT_FLUSH, "Straight Flush, Five-high"],
    ["7c 7d 7h 7s 2c", CATEGORY.QUADS, "Four of a Kind, Sevens"],
    ["Kc Kd Kh 9s 9c", CATEGORY.FULL_HOUSE, "Full House, Kings full of Nines"],
    ["Ah Jh 8h 4h 2h", CATEGORY.FLUSH, "Flush, Ace-high"],
    ["Tc 9d 8h 7s 6c", CATEGORY.STRAIGHT, "Straight, Ten-high"],
    ["5c 4d 3h 2s Ac", CATEGORY.STRAIGHT, "Straight, Five-high"],
    ["6c 6d 6h Ks 2c", CATEGORY.TRIPS, "Three of a Kind, Sixes"],
    ["Jc Jd 4h 4s Ac", CATEGORY.TWO_PAIR, "Two Pair, Jacks and Fours"],
    ["Qc Qd 9h 5s 2c", CATEGORY.PAIR, "Pair of Queens"],
    ["Ac Jd 9h 5s 2c", CATEGORY.HIGH_CARD, "Ace-high"],
  ])("%s → %s", (cards, cat, name) => {
    const v = h(cards);
    expect(v.category).toBe(cat);
    expect(v.name).toBe(name);
  });

  it("orders categories correctly", () => {
    const ladder = [
      "Ac Jd 9h 5s 2c",
      "2c 2d 9h 5s 3c",
      "2c 2d 3h 3s 4c",
      "2c 2d 2h 4s 5c",
      "5c 4d 3h 2s Ac",
      "2h 4h 6h 8h 9h",
      "2c 2d 2h 3s 3c",
      "2c 2d 2h 2s 3c",
      "5d 4d 3d 2d Ad",
    ];
    for (let i = 1; i < ladder.length; i++) beats(ladder[i], ladder[i - 1]);
  });
});

describe("tie-breaks", () => {
  it("straight flush: higher top card; wheel is lowest", () => {
    beats("Ts 9s 8s 7s 6s", "9h 8h 7h 6h 5h");
    beats("6d 5d 4d 3d 2d", "5c 4c 3c 2c Ac");
    ties("9h 8h 7h 6h 5h", "9s 8s 7s 6s 5s");
  });
  it("quads: quad rank, then kicker", () => {
    beats("8c 8d 8h 8s 2c", "7c 7d 7h 7s Ac");
    beats("7c 7d 7h 7s Kc", "7c 7d 7h 7s Qc");
  });
  it("full house: trips rank, then pair rank", () => {
    beats("Qc Qd Qh 2s 2c", "Jc Jd Jh As Ac");
    beats("Qc Qd Qh 9s 9c", "Qc Qd Qh 8s 8c");
  });
  it("flush: compares all five cards in order", () => {
    beats("Ah Jh 8h 4h 3h", "Ad Jd 8d 4d 2d");
    beats("Ah Kh 3h 4h 2h", "As Qs Js Ts 8s");
    ties("Ah Jh 8h 4h 2h", "Ad Jd 8d 4d 2d");
  });
  it("straight: top card only, suits never matter", () => {
    beats("6c 5d 4h 3s 2c", "5c 4d 3h 2s Ac");
    ties("Tc 9d 8h 7s 6c", "Th 9c 8d 7c 6h");
  });
  it("trips: trip rank, then both kickers", () => {
    beats("9c 9d 9h 3s 2c", "8c 8d 8h As Kc");
    beats("9c 9d 9h As 3c", "9c 9d 9h Ks Qc");
    beats("9c 9d 9h As 4c", "9c 9d 9h Ad 3c");
  });
  it("two pair: high pair, low pair, kicker", () => {
    beats("Kc Kd 3h 3s 2c", "Qc Qd Jh Js Ac");
    beats("Kc Kd 4h 4s 2c", "Kc Kd 3h 3s Ac");
    beats("Kc Kd 4h 4s Ac", "Kh Ks 4d 4c Qc");
    ties("Kc Kd 4h 4s Ac", "Kh Ks 4d 4c Ad");
  });
  it("pair: pair rank, then three kickers", () => {
    beats("Tc Td 4h 3s 2c", "9c 9d Ah Ks Qc");
    beats("Tc Td Ah 3s 2c", "Th Ts Kh Qs Jc");
    beats("Tc Td Ah Ks 3c", "Th Ts Ad Kd 2c");
    beats("Tc Td Ah Ks Qc", "Th Ts Ad Kd Jc");
  });
  it("high card: all five cards", () => {
    beats("Ac Kd 9h 5s 3c", "Ac Kd 9h 5s 2c");
    beats("Ac Qd 9h 5s 3c", "Ad Jd Th 8s 6c");
    ties("Ac Kd 9h 5s 3c", "Ad Kh 9c 5d 3s");
  });
});

describe("7-card selection", () => {
  it("picks the best five", () => {
    const v = h("As Ks 2d 3c Qs Js Ts");
    expect(v.name).toBe("Royal Flush");
    expect(v.cards.sort()).toEqual(["As", "Js", "Ks", "Qs", "Ts"].sort());
  });
  it("board plays: both players tie", () => {
    const board = "Ac Kc Qc Jc Tc";
    ties(`${board} 2d 3d`, `${board} 4h 5h`);
  });
  it("six-card straight uses the highest five", () => {
    expect(h("9c 8d 7h 6s 5c 4d 2h").name).toBe("Straight, Nine-high");
  });
  it("two trips make a full house with the higher trips", () => {
    expect(h("9c 9d 9h 5s 5c 5d 2h").name).toBe("Full House, Nines full of Fives");
  });
  it("three pairs use the best two plus the best kicker", () => {
    const v = h("Ac Ad Kh Ks 2c 2d Qh");
    expect(v.name).toBe("Two Pair, Aces and Kings");
    ties("Ac Ad Kh Ks 2c 2d Qh", "Ah As Kc Kd Qd 3c 4c");
  });
  it("quads take the best kicker from the board", () => {
    ties("7c 7d 7h 7s Ac 2d 3h", "7c 7d 7h 7s Ah Kd Qh");
  });
  it("flush beats straight when both are available", () => {
    expect(h("9h 8h 7c 6h 5h 2h Kd").category).toBe(CATEGORY.FLUSH);
  });
  it("winners() returns every tied index", () => {
    const vals = ["Ac Kd 9h 5s 3c", "Ad Kh 9c 5d 3s", "2c 2d 9h 5s 3c"].map(h);
    expect(winners(vals)).toEqual([2]);
    expect(winners(vals.slice(0, 2))).toEqual([0, 1]);
  });
});

describe("properties", () => {
  const sevenCards = fc.shuffledSubarray(fullDeck(), { minLength: 7, maxLength: 7 });
  it("score never depends on card order", () => {
    fc.assert(
      fc.property(sevenCards, (cards) => {
        const a = evaluate(cards).score;
        const b = evaluate([...cards].reverse()).score;
        return a === b;
      }),
    );
  });
  it("best-of-7 is at least as good as any 5-card subset", () => {
    fc.assert(
      fc.property(sevenCards, (cards) => evaluate(cards).score >= evaluate(cards.slice(0, 5)).score),
    );
  });
  it("returns exactly five cards drawn from the input", () => {
    fc.assert(
      fc.property(sevenCards, (cards) => {
        const v = evaluate(cards);
        return v.cards.length === 5 && v.cards.every((c) => cards.includes(c));
      }),
    );
  });
});
