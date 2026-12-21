// Cards are two-character codes: rank + suit, e.g. "As", "Td", "9c".
export type Suit = "s" | "h" | "d" | "c";
export type Card = string;

export const RANKS = "23456789TJQKA";
export const SUITS: Suit[] = ["s", "h", "d", "c"];

/** 2..14 (ace high). */
export const rankOf = (c: Card): number => RANKS.indexOf(c[0]) + 2;
export const suitOf = (c: Card): Suit => c[1] as Suit;

export const fullDeck = (): Card[] => SUITS.flatMap((s) => [...RANKS].map((r) => r + s));

export const isCard = (c: unknown): c is Card =>
  typeof c === "string" && c.length === 2 && RANKS.includes(c[0]) && "shdc".includes(c[1]);

/** Returns a random integer in [0, maxExclusive). */
export type RandomInt = (maxExclusive: number) => number;

/** Cryptographically secure, unbiased (rejection sampling). Works in browsers, Node and Workers. */
export const cryptoRandomInt: RandomInt = (max) => {
  if (!Number.isInteger(max) || max <= 0 || max > 0x100000000) throw new Error(`bad range ${max}`);
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / max) * max;
  for (;;) {
    globalThis.crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
};

/** Fisher–Yates. Never mutates the input. */
export function shuffle<T>(items: readonly T[], rnd: RandomInt = cryptoRandomInt): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const freshShuffledDeck = (rnd?: RandomInt) => shuffle(fullDeck(), rnd);
