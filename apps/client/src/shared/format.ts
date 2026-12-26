// Number formatting shared by the HUD and the scene labels.
export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

/** Chips as Indian rupees at the host's rate (rupees per 1,000 chips): "₹2,50,000", "₹125.50", "−₹500". */
export function rupees(chips: number, per1000: number) {
  const v = Math.round((chips * per1000) / 10) / 100;
  const digits = Number.isInteger(v) ? 0 : 2;
  return `${v < 0 ? "−" : ""}₹${Math.abs(v).toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** The seat pod's monogram: first letters of the first two words ("Ada Lovelace" → "AL"), or one letter. */
export function monogram(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = (w: string) => Array.from(w)[0] ?? "";
  if (words.length === 0) return "?";
  return (first(words[0]) + (words.length > 1 ? first(words[1]) : "")).toUpperCase();
}

/** True when dark text reads better than light text on this "#rrggbb" colour (relative luminance). */
export function darkTextOn(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const lin = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const L = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return L > 0.35;
}

const RANK_SHORT: Record<string, string> = {
  Aces: "As", Kings: "Ks", Queens: "Qs", Jacks: "Js", Tens: "10s", Nines: "9s", Eights: "8s",
  Sevens: "7s", Sixes: "6s", Fives: "5s", Fours: "4s", Threes: "3s", Twos: "2s",
};
/** A hand name short enough for a seat pod: "Pair of Jacks" → "Pair of Js", "Two Pair, …" → "Two Pair". */
export function shortHand(name: string): string {
  const [head, rest = ""] = name.split(", ");
  const rank = (w: string) => RANK_SHORT[w] ?? w;
  if (head.startsWith("Pair of ")) return `Pair of ${rank(head.slice(8))}`;
  if (head === "Three of a Kind") return `Trips ${rank(rest)}`;
  if (head === "Four of a Kind") return `Quads ${rank(rest)}`;
  if (head === "Straight Flush") return "Str. Flush";
  return head;
}

const RANK_ONE: Record<string, string> = {
  Ace: "A", King: "K", Queen: "Q", Jack: "J", Ten: "10", Nine: "9", Eight: "8",
  Seven: "7", Six: "6", Five: "5", Four: "4", Three: "3", Two: "2",
};
/**
 * The hand label on your cards (Y12): the proper name, with what makes it in brackets.
 * "King-high" → "High card (K)", "Pair of Eights" → "Pair (8s)", "Two Pair, Queens and Sixes" →
 * "Two pair (Qs, 6s)", "Flush, Ace-high" → "Flush (A high)", "Full House, Kings full of Nines" →
 * "Full house (Ks over 9s)", "Royal Flush" stays as it is.
 */
export function handLabel(name: string): string {
  const [head, rest = ""] = name.split(", ");
  const many = (w: string) => RANK_SHORT[w] ?? w;
  const one = (w: string) => RANK_ONE[w] ?? w;
  if (head.endsWith("-high") && !rest) return `High card (${one(head.slice(0, -5))})`;
  if (head.startsWith("Pair of ")) return `Pair (${many(head.slice(8))})`;
  if (head === "Two Pair") {
    const [a, b] = rest.split(" and ");
    return `Two pair (${many(a)}, ${many(b)})`;
  }
  if (head === "Three of a Kind") return `Three of a kind (${many(rest)})`;
  if (head === "Four of a Kind") return `Four of a kind (${many(rest)})`;
  if (head === "Full House") {
    const [a, b] = rest.split(" full of ");
    return `Full house (${many(a)} over ${many(b)})`;
  }
  if (head === "Straight" || head === "Flush" || head === "Straight Flush") {
    const label = head === "Straight Flush" ? "Straight flush" : head;
    return rest.endsWith("-high") ? `${label} (${one(rest.slice(0, -5))} high)` : label;
  }
  return head === "Royal Flush" ? "Royal flush" : name;
}
