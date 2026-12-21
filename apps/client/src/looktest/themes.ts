// Look-test themes. Each is a "place"; the comic shading toggle layers on top of any of them.

export type ThemeId = "gameshow" | "tavern" | "paper" | "space";

export interface Theme {
  id: ThemeId;
  key: string;
  name: string;
  blurb: string;
  bg: string;
  floor: string;
  felt: string;
  rail: string;
  trim: string;
  base: string;
  accent: string;
  cardFace: string;
  cardInk: string;
  cardRed: string;
  cardBack: string;
  cardBack2: string;
  cardEdge: string;
  chips: string[];
  chipInlay: string;
  avatars: string[];
  hemi: { sky: string; ground: string; intensity: number };
  keyLight: { color: string; intensity: number; position: [number, number, number] };
  fill: { color: string; intensity: number; position: [number, number, number] };
  rx: number;
  rz: number;
  cardThickness: number;
  gloss: { rough: number; clearcoat: number };
  font: (px: number) => string;
  bloom: number;
}

export const THEMES: Theme[] = [
  {
    id: "gameshow",
    key: "1",
    name: "Prime Time",
    blurb: "1970s TV game show: lacquer, walnut, gold trim and marquee bulbs.",
    bg: "#6E5A6E",
    floor: "#7A4E3A",
    felt: "#2F8F8A",
    rail: "#E2703A",
    trim: "#E9B949",
    base: "#5B3A29",
    accent: "#E9B949",
    cardFace: "#F7EEDC",
    cardInk: "#2B2233",
    cardRed: "#C8413B",
    cardBack: "#E2703A",
    cardBack2: "#2F8F8A",
    cardEdge: "#F1E4C8",
    chips: ["#C8413B", "#2F8F8A", "#E9B949", "#F1E4C8"],
    chipInlay: "#F7EEDC",
    avatars: ["#E2703A", "#2F8F8A", "#E9B949", "#C8413B", "#8FB9A8", "#F1A66A", "#7A9CC6", "#D98BA0"],
    hemi: { sky: "#FFE9D2", ground: "#5B3A29", intensity: 1.1 },
    keyLight: { color: "#FFE2BD", intensity: 2.6, position: [4, 9, 5] },
    fill: { color: "#9FD6D2", intensity: 0.8, position: [-6, 4, -3] },
    rx: 2.9,
    rz: 2.9,
    cardThickness: 0.014,
    gloss: { rough: 0.28, clearcoat: 1 },
    font: (px) => `900 ${px}px 'Trebuchet MS', 'Arial Black', sans-serif`,
    bloom: 0.9,
  },
  {
    id: "tavern",
    key: "2",
    name: "Lantern Tavern",
    blurb: "Hand-painted fantasy inn: oak, brass, coins and lantern light.",
    bg: "#3F5A7A",
    floor: "#6B4A33",
    felt: "#4F7A55",
    rail: "#8A5A3B",
    trim: "#C9A14A",
    base: "#6B4329",
    accent: "#FFC58A",
    cardFace: "#EAD9B5",
    cardInk: "#3A2A20",
    cardRed: "#A23E48",
    cardBack: "#A23E48",
    cardBack2: "#C9A14A",
    cardEdge: "#D9C49A",
    chips: ["#B87333", "#C0C4CC", "#D4AF37", "#3F9E6E"],
    chipInlay: "#F3E2B0",
    avatars: ["#C98B5A", "#8E9C6B", "#B5764F", "#7F8FA6", "#D2A86E", "#9B6B8E", "#A3B18A", "#C07A62"],
    hemi: { sky: "#FFD9A8", ground: "#4A3A2E", intensity: 0.9 },
    keyLight: { color: "#FFC58A", intensity: 2.4, position: [2, 8, 3] },
    fill: { color: "#8FB3E0", intensity: 1.0, position: [-7, 5, -4] },
    rx: 2.8,
    rz: 2.8,
    cardThickness: 0.022,
    gloss: { rough: 0.7, clearcoat: 0 },
    font: (px) => `bold ${px}px Georgia, 'Times New Roman', serif`,
    bloom: 0.6,
  },
  {
    id: "paper",
    key: "3",
    name: "Papercraft",
    blurb: "Layered cut-paper diorama: cardstock, soft drop shadows, storybook colours.",
    bg: "#9FC4BE",
    floor: "#E9DCC3",
    felt: "#3FA7A0",
    rail: "#EE7B6A",
    trim: "#E2B04A",
    base: "#F4E9D8",
    accent: "#E2B04A",
    cardFace: "#FBF6EC",
    cardInk: "#3B3B58",
    cardRed: "#E0584A",
    cardBack: "#EE7B6A",
    cardBack2: "#FBF6EC",
    cardEdge: "#F4E9D8",
    chips: ["#EE7B6A", "#3FA7A0", "#E2B04A", "#5B6C8F"],
    chipInlay: "#FBF6EC",
    avatars: ["#EE7B6A", "#5B6C8F", "#E2B04A", "#7FB77E", "#D98BA0", "#6FA8C9", "#C9A27E", "#A88BC9"],
    hemi: { sky: "#FFF4E0", ground: "#8A9A8E", intensity: 1.2 },
    keyLight: { color: "#FFF0D8", intensity: 2.2, position: [3, 9, 6] },
    fill: { color: "#CDE7F0", intensity: 0.7, position: [-6, 5, -2] },
    rx: 3.3,
    rz: 2.25,
    cardThickness: 0.012,
    gloss: { rough: 1, clearcoat: 0 },
    font: (px) => `bold ${px}px 'Segoe Print', 'Comic Sans MS', cursive`,
    bloom: 0.3,
  },
  {
    id: "space",
    key: "4",
    name: "Space Lounge",
    blurb: "Retro-future space station: pastel plastics, chrome, a nebula window.",
    bg: "#7C7AA6",
    floor: "#8E86B8",
    felt: "#5FB8A6",
    rail: "#F4A98A",
    trim: "#D8DEE9",
    base: "#B5A8D6",
    accent: "#9FF5DC",
    cardFace: "#FFFDF7",
    cardInk: "#3A3560",
    cardRed: "#E46A7E",
    cardBack: "#9D8FD1",
    cardBack2: "#9FF5DC",
    cardEdge: "#EDE8FA",
    chips: ["#7FE0C4", "#F4A98A", "#B9A6F0", "#FFF3D6"],
    chipInlay: "#9FF5DC",
    avatars: ["#F4A98A", "#7FE0C4", "#B9A6F0", "#FFD38A", "#8EC5FF", "#F5A3C7", "#C7E58A", "#FFB49A"],
    hemi: { sky: "#EAF2FF", ground: "#5D5A80", intensity: 1.1 },
    keyLight: { color: "#FFF1E6", intensity: 2.2, position: [3, 9, 4] },
    fill: { color: "#B7A4FF", intensity: 0.9, position: [-6, 4, -4] },
    rx: 3.4,
    rz: 2.3,
    cardThickness: 0.014,
    gloss: { rough: 0.22, clearcoat: 1 },
    font: (px) => `bold ${px}px 'Century Gothic', Futura, 'Segoe UI', sans-serif`,
    bloom: 0.8,
  },
];

export const themeById = (id: ThemeId) => THEMES.find((t) => t.id === id)!;
