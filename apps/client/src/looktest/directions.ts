// The three look directions (docs/look-directions.md). Throwaway: deleted once a look is locked (plan 1.4).
export type LookId = "A" | "B" | "C";

export interface Look {
  id: LookId;
  name: string;
  tagline: string;
  /** Board print. */
  felt: string;
  feltLight: string;
  print: string;
  /** Board frame. */
  frame: string;
  frameRough: number;
  frameClear: number;
  /** What the board sits on / the world colour. */
  ground: string;
  sky: [string, string];
  ink: string;
  paper: string;
  red: string;
  /** Player colours (one per figure). */
  players: string[];
  /** Chip colours by value: 5, 25, 100, 500. */
  chips: [string, string, string, string];
  chipRough: number;
  chipClear: number;
  cardBorder: number;
  keyColor: string;
  keyIntensity: number;
  fill: [string, string, number];
  exposure: number;
}

export const LOOKS: Record<LookId, Look> = {
  A: {
    id: "A",
    name: "Peg & Paint",
    tagline: "A painted wooden game set, printed board, one hand.",
    felt: "#2E8C86",
    feltLight: "#3A9F98",
    print: "#F4EBDD",
    frame: "#6B4630",
    frameRough: 0.42,
    frameClear: 0.5,
    ground: "#8A5A3C",
    sky: ["#3A2A24", "#1E1715"],
    ink: "#2B2A33",
    paper: "#F4EBDD",
    red: "#E0533D",
    players: ["#E0533D", "#2F3F6B", "#E7B73A", "#5A9B5E", "#B5577E", "#2E8C86"],
    chips: ["#E0533D", "#2F3F6B", "#2B2A33", "#E7B73A"],
    chipRough: 0.55,
    chipClear: 0.3,
    cardBorder: 0,
    keyColor: "#FFE2B8",
    keyIntensity: 34,
    fill: ["#F6E3C6", "#5A4034", 0.55],
    exposure: 1.0,
  },
  B: {
    id: "B",
    name: "Vinyl Club",
    tagline: "Designer-toy figurines on a moulded, bold graphic board.",
    felt: "#1F6F78",
    feltLight: "#2A8590",
    print: "#F3EEE6",
    frame: "#5B4BDB",
    frameRough: 0.3,
    frameClear: 0.9,
    ground: "#F0C24B",
    sky: ["#7A6CF0", "#3B2F8F"],
    ink: "#1E1B2E",
    paper: "#FFFFFF",
    red: "#F0476E",
    players: ["#FF7AA8", "#4FB3FF", "#FFC53D", "#3CCB9A", "#9B7BFF", "#FF8A4C"],
    chips: ["#F0476E", "#4FB3FF", "#1E1B2E", "#FFC53D"],
    chipRough: 0.28,
    chipClear: 0.8,
    cardBorder: 10,
    keyColor: "#FFFFFF",
    keyIntensity: 30,
    fill: ["#E8E4FF", "#6A5AC8", 0.9],
    exposure: 1.0,
  },
  C: {
    id: "C",
    name: "Pop-up Board",
    tagline: "Papercraft: illustrated standees, punch-out tokens, paper scenery.",
    felt: "#7FA37A",
    feltLight: "#8DB287",
    print: "#F2E9D8",
    frame: "#C4553A",
    frameRough: 0.9,
    frameClear: 0,
    ground: "#D9C9A8",
    sky: ["#5B4E7A", "#3D3557"],
    ink: "#2A2622",
    paper: "#F2E9D8",
    red: "#C4553A",
    players: ["#C4553A", "#4C6A92", "#D9A441", "#7FA37A", "#8A5A86", "#3D3557"],
    chips: ["#C4553A", "#4C6A92", "#2A2622", "#D9A441"],
    chipRough: 0.95,
    chipClear: 0,
    cardBorder: 0,
    keyColor: "#FFF1DE",
    keyIntensity: 24,
    fill: ["#FFF4E4", "#7A6A8A", 1.1],
    exposure: 1.0,
  },
};
