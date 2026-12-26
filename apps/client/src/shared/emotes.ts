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
  dab: "🕺",
  lgtv: "📺",
};

export const EMOTE_LABEL: Partial<Record<Emote, string>> = {
  poker: "poker face",
  money: "money eyes",
  gg: "good game",
  crossed: "fingers crossed",
  dab: "dab (for a cold play)",
  lgtv: "LG TV",
};

/** The big ones, with drawn art (shared/EmoteArt.tsx) and a row of their own in the tray. */
export const SHOWSTOPPERS: readonly Emote[] = ["dab", "lgtv"];

/** Seconds into the LG TV emote when it bursts into sparkles (its sound clip bursts then too). */
export const LGTV_BURST = 1.7;
/** Seconds into the dab when the pose locks (the 808 lands then). */
export const DAB_LOCK = 0.22;
/** How long an emote stays up, ms. */
export const emoteMs = (e: Emote) => (e === "lgtv" ? 3500 : 2600);

/** How each emote moves (CSS `.m-*`) and the little things that fly off it. */
export const EMOTE_STYLE: Record<Emote, { motion: string; bits?: string[]; fall?: boolean }> = {
  wave: { motion: "wag" },
  laugh: { motion: "bounce", bits: ["🤣", "HA", "HA"] },
  cry: { motion: "sob", bits: ["💧", "💧", "💧", "💧"], fall: true },
  angry: { motion: "rattle", bits: ["💨", "💢", "💨"] },
  clap: { motion: "clap", bits: ["✨", "✨", "✨"] },
  thumbs: { motion: "punch" },
  think: { motion: "tilt", bits: ["?", "?", "?"] },
  cool: { motion: "slide" },
  shock: { motion: "jolt", bits: ["❗", "❗"] },
  sweat: { motion: "rattle", bits: ["💦", "💦"], fall: true },
  money: { motion: "bounce", bits: ["💸", "🪙", "💵", "🪙"] },
  poker: { motion: "still", bits: [".", ".", "."] },
  fire: { motion: "flicker" },
  skull: { motion: "nod" },
  eyes: { motion: "look" },
  pray: { motion: "glow", bits: ["✨", "✨", "✨"] },
  gg: { motion: "nod", bits: ["🍻", "✨"] },
  sleep: { motion: "breathe", bits: ["💤", "💤", "💤"] },
  clown: { motion: "bounce", bits: ["🎈", "🎈"] },
  crossed: { motion: "tilt", bits: ["🍀", "✨", "🍀"] },
  dab: { motion: "art" },
  lgtv: { motion: "art" },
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

/** How a throwable travels ("strike" is the plane, scene/fx/PlaneStrike.tsx): CSS flight animation, time in the air (s) and arc height. */
export type Flight = "spin" | "tumble" | "float" | "wobble" | "fizz" | "strike";
/** What happens on landing: the impact effect drawn over the target seat. */
export type Impact = "splat" | "crack" | "pie" | "stink" | "boom" | "crash" | "petals" | "smooch" | "party";

export interface ThrowStyle {
  flight: Flight;
  time: number;
  arc: number;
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
  plane: { flight: "strike", time: 2.1, arc: 0, impact: "crash", bits: ["🔥", "💨", "🔩", "⚙️"], color: "#ff8a2e" },
  rose: { flight: "float", time: 1.1, arc: 0.6, impact: "petals", bits: ["🌸", "💗", "✨"], color: "#ff6f91" },
  kiss: { flight: "float", time: 1.0, arc: 0.5, impact: "smooch", bits: ["💕", "💖", "💘"], color: "#ff4f8b" },
  confetti: { flight: "spin", time: 0.9, arc: 0.9, impact: "party", bits: ["🎊", "✨", "🎈"], color: "#9be15d" },
};
