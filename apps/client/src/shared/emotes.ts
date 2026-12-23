// Icons for emotes and throwables, shared by the HUD (buttons) and the scene (floating effects),
// plus how each throwable flies and lands (scene/fx/Fx.tsx, styles.css, audio/throwSfx.ts).
import { EMOTES, THROWABLES } from "@poker/protocol";

export type Emote = (typeof EMOTES)[number];
export type Throwable = (typeof THROWABLES)[number];

export const EMOTE_ICON: Record<Emote, string> = {
  wave: "👋",
  laugh: "😂",
  cry: "😭",
  angry: "😤",
  clap: "👏",
  thumbs: "👍",
  think: "🤔",
  cool: "😎",
  shock: "😱",
  sweat: "😅",
  money: "🤑",
  poker: "😐",
  fire: "🔥",
  skull: "💀",
  eyes: "👀",
  pray: "🙏",
  gg: "🤝",
  sleep: "😴",
  clown: "🤡",
  crossed: "🤞",
};

export const EMOTE_LABEL: Partial<Record<Emote, string>> = {
  poker: "poker face",
  money: "money eyes",
  gg: "good game",
  crossed: "fingers crossed",
};

export const THROW_ICON: Record<Throwable, string> = {
  tomato: "🍅",
  egg: "🥚",
  pie: "🥧",
  poop: "💩",
  bomb: "💣",
  plane: "✈️",
  rose: "🌹",
  kiss: "💋",
  confetti: "🎉",
};

/** How a throwable travels: CSS flight animation, time in the air (s) and arc height. */
export type Flight = "spin" | "tumble" | "float" | "wobble" | "fizz" | "dive";
/** What happens on landing: the impact effect drawn over the target seat. */
export type Impact = "splat" | "crack" | "pie" | "stink" | "boom" | "crash" | "petals" | "smooch" | "party";

export interface ThrowStyle {
  flight: Flight;
  time: number;
  arc: number;
  /** Where in the flight the arc peaks (0..1, default 0.5): early means a steep fall at the end. */
  peak?: number;
  /** The plane only: when in the flight (0..1) it smashes into the buildings in its path. */
  hitAt?: number;
  impact: Impact;
  /** Particle emoji and color of the splash / particles. */
  bits: string[];
  color: string;
  /** Icon left on the seat after impact (stain), if any. */
  stain?: string;
}

export const THROW_STYLE: Record<Throwable, ThrowStyle> = {
  tomato: { flight: "spin", time: 0.85, arc: 0.7, impact: "splat", bits: ["🔴", "🍅"], color: "#e2412f", stain: "🍅" },
  egg: { flight: "tumble", time: 0.85, arc: 0.75, impact: "crack", bits: ["🍳", "🟡"], color: "#ffd84a", stain: "🍳" },
  pie: { flight: "wobble", time: 1.05, arc: 0.55, impact: "pie", bits: ["☁️", "🤍"], color: "#fff4dc", stain: "🥧" },
  poop: { flight: "tumble", time: 0.95, arc: 0.85, impact: "stink", bits: ["🪰", "💨"], color: "#7a4a22", stain: "💩" },
  bomb: { flight: "fizz", time: 1.25, arc: 1.1, impact: "boom", bits: ["💥", "💨", "🔥"], color: "#ffb02e" },
  plane: { flight: "dive", time: 2.6, arc: 0.7, peak: 0.4, hitAt: 0.76, impact: "crash", bits: ["🔥", "💨", "🔩", "⚙️"], color: "#ff8a2e" },
  rose: { flight: "float", time: 1.1, arc: 0.6, impact: "petals", bits: ["🌸", "💗", "✨"], color: "#ff6f91" },
  kiss: { flight: "float", time: 1.0, arc: 0.5, impact: "smooch", bits: ["💕", "💖", "💘"], color: "#ff4f8b" },
  confetti: { flight: "spin", time: 0.9, arc: 0.9, impact: "party", bits: ["🎊", "✨", "🎈"], color: "#9be15d" },
};
