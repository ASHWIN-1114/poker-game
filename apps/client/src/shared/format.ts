// Number formatting shared by the HUD and the scene labels.
export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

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
