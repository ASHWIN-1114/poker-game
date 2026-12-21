// Icons for emotes and throwables, shared by the HUD (buttons) and the scene (floating effects).
import { EMOTES, THROWABLES } from "@poker/protocol";

export const EMOTE_ICON: Record<(typeof EMOTES)[number], string> = {
  wave: "👋",
  laugh: "😂",
  cry: "😭",
  angry: "😤",
  clap: "👏",
  thumbs: "👍",
  think: "🤔",
  cool: "😎",
};
export const THROW_ICON: Record<(typeof THROWABLES)[number], string> = {
  tomato: "🍅",
  rose: "🌹",
  chip: "🪙",
  confetti: "🎉",
  duck: "🦆",
};
