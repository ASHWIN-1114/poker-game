// Your best hand right now, from your own two cards and the board so far (the "hand strength"
// label, host setting showHandStrength). Only ever your own cards: other players' are unknown.
import { evaluate } from "@poker/engine";

const PLURAL: Record<string, string> = {
  A: "Aces", K: "Kings", Q: "Queens", J: "Jacks", T: "Tens", "9": "Nines", "8": "Eights",
  "7": "Sevens", "6": "Sixes", "5": "Fives", "4": "Fours", "3": "Threes", "2": "Twos",
};
const NAME: Record<string, string> = {
  A: "Ace", K: "King", Q: "Queen", J: "Jack", T: "Ten", "9": "Nine", "8": "Eight",
  "7": "Seven", "6": "Six", "5": "Five", "4": "Four", "3": "Three", "2": "Two",
};
const ORDER = "23456789TJQKA";

/** The hand name ("Pair of Jacks", "Flush, Ace-high", "King-high"), or null without two hole cards. */
export function liveHand(hole: readonly string[] | null, board: readonly string[]): string | null {
  if (!hole || hole.length !== 2) return null;
  const cards = [...hole, ...board];
  if (cards.length >= 5) return evaluate(cards.slice(0, 7)).name;
  // Before the flop: a pocket pair or the high card.
  const [a, b] = hole.map((c) => c[0]);
  if (a === b) return `Pair of ${PLURAL[a]}`;
  const hi = ORDER.indexOf(a) > ORDER.indexOf(b) ? a : b;
  return `${NAME[hi]}-high`;
}
