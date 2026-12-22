// Look v5 "Midnight Felt" (docs/art-direction.md §3): every colour and font the 3D scene uses.
// The HUD reads the same values as CSS variables in styles.css `:root` (kebab-case names, plus
// `--<name>-rgb` channels for transparent variants); `test/theme.test.ts` keeps the two in step and
// fails on any colour literal outside this file and `:root`.

export const PALETTE = {
  // Neutrals
  void: "#0B0D12", // backdrop edge
  voidWarm: "#1A1418", // backdrop centre
  shade: "#040508", // shadows and overlays
  ink: "#16181D", // panel base, black suits
  ink2: "#20232A",
  ink3: "#2B2F38",
  white: "#FFFFFF",
  ivory: "#FBF6EA", // card faces, primary text
  ivoryEdge: "#E3D9C3",
  // Table
  felt: "#0E5C4C",
  feltHi: "#13735F",
  feltLo: "#0A4A3D",
  rail: "#1C1214",
  railHi: "#3A2427",
  brass: "#D9A84E",
  brassHi: "#EBC57A",
  brassLo: "#A87C34",
  navy: "#173A6B", // card back
  navyLo: "#0F2747",
  // Accents
  coral: "#F0584A", // Fold, danger, timer < 5 s
  coralHi: "#F47D70",
  coralLo: "#D23E31", // red suits (darker for contrast on ivory)
  coralText: "#F7B4AE",
  mint: "#5FD3A5", // Check/Call, time bank, wins
  mintLo: "#3FAE83",
  gold: "#F5C04A", // Raise, pot, the winner
  goldHi: "#F8D27A",
  goldLo: "#DDA232",
  // Chips (saturated denominations)
  chipBlue: "#3B7FD9",
  chipPurple: "#8A5BD6",
  // 4-colour deck (diamonds blue, clubs green; dark enough to read on ivory)
  suitBlue: "#2463C7",
  suitGreen: "#1C8552",
  // Light
  keyLight: "#FFD9A6", // warm overhead key
  fillSky: "#F3D9B8",
  fillGround: "#2A2026",
  rimLight: "#A9BCDB", // cool back rim
  heroLight: "#FFE7C4",
} as const;

export type PaletteKey = keyof typeof PALETTE;

/** HDR colours (above 1, not tone mapped) for things that should bloom. */
export const GLOW = {
  turnRing: [2.2, 1.5, 0.6] as [number, number, number],
};

/** Chip colour per value, in CHIP_VALUES order (5k, 1k, 500, 100, 25, 5, 1). */
export const CHIP_COLORS = [PALETTE.gold, PALETTE.chipPurple, PALETTE.ink, PALETTE.mintLo, PALETTE.chipBlue, PALETTE.coral, PALETTE.ivory];
/**
 * Per chip value (same order): edge-spot colour, inlay disc colour and the value's colour on the inlay.
 * Light chips get dark spots; the 5k chip gets an ink inlay with gold numerals.
 */
export const CHIP_TRIM = [
  { spot: PALETTE.ink, inlay: PALETTE.ink, value: PALETTE.gold },
  { spot: PALETTE.ivory, inlay: PALETTE.ivory, value: PALETTE.chipPurple },
  { spot: PALETTE.ivory, inlay: PALETTE.ivory, value: PALETTE.ink },
  { spot: PALETTE.ivory, inlay: PALETTE.ivory, value: PALETTE.mintLo },
  { spot: PALETTE.ivory, inlay: PALETTE.ivory, value: PALETTE.chipBlue },
  { spot: PALETTE.ivory, inlay: PALETTE.ivory, value: PALETTE.coralLo },
  { spot: PALETTE.chipBlue, inlay: PALETTE.ivory, value: PALETTE.chipBlue },
];

/** Suit colours on the cards: 2-colour deck, and the 4-colour option (diamonds blue, clubs green). */
export const SUIT_COLORS = { red: PALETTE.coralLo, black: PALETTE.ink, blue: PALETTE.suitBlue, green: PALETTE.suitGreen };

export const FONT = {
  display: '"Fredoka Variable", "Inter Variable", system-ui, sans-serif', // numbers, buttons, titles
  body: '"Inter Variable", system-ui, sans-serif',
  /** The family name canvas textures wait for before drawing (document.fonts.load). */
  displayFamily: "Fredoka Variable",
};

/** `#RRGGBB` + alpha → a canvas/CSS `rgba()` string. */
export function rgba(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
