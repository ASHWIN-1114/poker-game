// How rare a hand is (0 = high card … 9 = royal flush), from the engine's hand name.
// Drives banner styling now and stings/camera later.
const HAND_TIER: Record<string, number> = {
  "High Card": 0,
  Pair: 1,
  "Two Pair": 2,
  "Three of a Kind": 3,
  Straight: 4,
  Flush: 5,
  "Full House": 6,
  "Four of a Kind": 7,
  "Straight Flush": 8,
  "Royal Flush": 9,
};

// Longest first, so "Straight Flush" is not read as "Straight".
const KEYS = Object.keys(HAND_TIER).sort((a, b) => b.length - a.length);

export function handTier(name: string | null) {
  if (!name) return 0;
  const key = KEYS.find((k) => name.startsWith(k));
  return key ? HAND_TIER[key] : 0;
}
