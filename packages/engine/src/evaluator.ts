// Hand evaluation: best 5 of 5–7 cards. Scores compare directly (higher wins, equal ties).
import { type Card, rankOf, suitOf } from "./cards";

export const CATEGORY = {
  HIGH_CARD: 0,
  PAIR: 1,
  TWO_PAIR: 2,
  TRIPS: 3,
  STRAIGHT: 4,
  FLUSH: 5,
  FULL_HOUSE: 6,
  QUADS: 7,
  STRAIGHT_FLUSH: 8,
} as const;

export const CATEGORY_NAMES = [
  "High Card",
  "Pair",
  "Two Pair",
  "Three of a Kind",
  "Straight",
  "Flush",
  "Full House",
  "Four of a Kind",
  "Straight Flush",
];

export interface HandValue {
  score: number;
  category: number;
  /** Human name, e.g. "Full House, Kings full of Nines". */
  name: string;
  /** The five cards that make the hand, most important first. */
  cards: Card[];
}

const NAMES = ["", "", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Jack", "Queen", "King", "Ace"];
const rankName = (r: number) => NAMES[r];
const plural = (r: number) => (r === 6 ? "Sixes" : `${NAMES[r]}s`);

interface Five {
  score: number;
  category: number;
  kick: number[];
}

function eval5(cards: Card[]): Five {
  const ranks = cards.map(rankOf).sort((a, b) => b - a);
  const flush = cards.every((c) => suitOf(c) === suitOf(cards[0]));
  const unique = new Set(ranks).size === 5;
  let straightHigh = 0;
  if (unique) {
    if (ranks[0] - ranks[4] === 4) straightHigh = ranks[0];
    else if (ranks[0] === 14 && ranks[1] === 5) straightHigh = 5; // wheel A-2-3-4-5
  }

  const counts = new Map<number, number>();
  for (const r of ranks) counts.set(r, (counts.get(r) ?? 0) + 1);
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const byGroup = groups.map((g) => g[0]);

  let category: number;
  let kick: number[];
  if (straightHigh && flush) {
    category = CATEGORY.STRAIGHT_FLUSH;
    kick = [straightHigh];
  } else if (groups[0][1] === 4) {
    category = CATEGORY.QUADS;
    kick = byGroup;
  } else if (groups[0][1] === 3 && groups[1][1] === 2) {
    category = CATEGORY.FULL_HOUSE;
    kick = byGroup;
  } else if (flush) {
    category = CATEGORY.FLUSH;
    kick = ranks;
  } else if (straightHigh) {
    category = CATEGORY.STRAIGHT;
    kick = [straightHigh];
  } else if (groups[0][1] === 3) {
    category = CATEGORY.TRIPS;
    kick = byGroup;
  } else if (groups[0][1] === 2 && groups[1][1] === 2) {
    category = CATEGORY.TWO_PAIR;
    kick = byGroup;
  } else if (groups[0][1] === 2) {
    category = CATEGORY.PAIR;
    kick = byGroup;
  } else {
    category = CATEGORY.HIGH_CARD;
    kick = ranks;
  }

  let score = category;
  for (let i = 0; i < 5; i++) score = score * 15 + (kick[i] ?? 0);
  return { score, category, kick };
}

function describe(f: Five): string {
  const [a, b] = f.kick;
  switch (f.category) {
    case CATEGORY.STRAIGHT_FLUSH:
      return a === 14 ? "Royal Flush" : `Straight Flush, ${rankName(a)}-high`;
    case CATEGORY.QUADS:
      return `Four of a Kind, ${plural(a)}`;
    case CATEGORY.FULL_HOUSE:
      return `Full House, ${plural(a)} full of ${plural(b)}`;
    case CATEGORY.FLUSH:
      return `Flush, ${rankName(a)}-high`;
    case CATEGORY.STRAIGHT:
      return `Straight, ${rankName(a)}-high`;
    case CATEGORY.TRIPS:
      return `Three of a Kind, ${plural(a)}`;
    case CATEGORY.TWO_PAIR:
      return `Two Pair, ${plural(a)} and ${plural(b)}`;
    case CATEGORY.PAIR:
      return `Pair of ${plural(a)}`;
    default:
      return `${rankName(a)}-high`;
  }
}

/** Orders the chosen five so the cards that matter come first (pairs before kickers, wheel ace last). */
function orderFive(cards: Card[], f: Five): Card[] {
  const order = new Map<number, number>();
  if (f.category === CATEGORY.STRAIGHT || f.category === CATEGORY.STRAIGHT_FLUSH) {
    const high = f.kick[0];
    return [...cards].sort((x, y) => {
      const rx = high === 5 && rankOf(x) === 14 ? 1 : rankOf(x);
      const ry = high === 5 && rankOf(y) === 14 ? 1 : rankOf(y);
      return ry - rx;
    });
  }
  f.kick.forEach((r, i) => order.set(r, i));
  return [...cards].sort((x, y) => (order.get(rankOf(x)) ?? 9) - (order.get(rankOf(y)) ?? 9));
}

/** Best hand from 5, 6 or 7 cards. */
export function evaluate(cards: Card[]): HandValue {
  if (cards.length < 5 || cards.length > 7) throw new Error(`evaluate needs 5–7 cards, got ${cards.length}`);
  let best: Five | null = null;
  let bestCards: Card[] = [];
  const n = cards.length;
  const pick: Card[] = [];
  const rec = (start: number) => {
    if (pick.length === 5) {
      const f = eval5(pick);
      if (!best || f.score > best.score) {
        best = f;
        bestCards = [...pick];
      }
      return;
    }
    for (let i = start; i <= n - (5 - pick.length); i++) {
      pick.push(cards[i]);
      rec(i + 1);
      pick.pop();
    }
  };
  rec(0);
  const b = best as unknown as Five;
  return { score: b.score, category: b.category, name: describe(b), cards: orderFive(bestCards, b) };
}

/** Indices of the winning entries (several on a tie). */
export function winners(values: HandValue[]): number[] {
  const top = Math.max(...values.map((v) => v.score));
  return values.flatMap((v, i) => (v.score === top ? [i] : []));
}
