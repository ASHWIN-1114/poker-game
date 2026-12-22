// Hidden avatar presets and random generation (server bots; the client shows only accentColor, decision 52).
import { ACCESSORY, BODY, BROWS, EXTRAS, EYES, HAIR, HAT, HEAD, MOUTH, OUTFIT, SKIN_TONES, type Avatar } from "./index";

export const HAIR_COLORS = ["#1F1A17", "#3B2A1E", "#6A4A2E", "#A7713F", "#D8B26E", "#B44A2A", "#9A9A9A", "#E9E2D6", "#6E4E8C", "#2E6B5A"];
export const EYE_COLORS = ["#3B2A1E", "#4B6A8C", "#4E7A4E", "#2B2B2B", "#7A5A3A", "#6B7F8E"];
export const OUTFIT_COLORS = ["#6B2E2A", "#2F4A6B", "#2F6E57", "#3A3A44", "#8A6A3A", "#7A3E6A", "#C8A15A", "#B8B0A0", "#4A6A7A", "#A44A3A"];

export interface Preset {
  id: string;
  label: string;
  avatar: Avatar;
}

const A = (a: Avatar) => a;

export const PRESETS: Preset[] = [
  { id: "dealer", label: "The Dealer", avatar: A({ body: "regular", skin: 2, head: "oval", eyes: "sharp", eyeColor: "#3B2A1E", brows: "bold", mouth: "smirk", extras: "moustache", hair: "side", hairColor: "#1F1A17", hat: "none", outfit: "waistcoat", outfitColor: "#6B2E2A", accentColor: "#C8A15A", accessory: "bowtie" }) },
  { id: "highroller", label: "High Roller", avatar: A({ body: "broad", skin: 4, head: "square", eyes: "sleepy", eyeColor: "#2B2B2B", brows: "soft", mouth: "grin", extras: "beard", hair: "buzz", hairColor: "#3B2A1E", hat: "fedora", outfit: "suit", outfitColor: "#3A3A44", accentColor: "#C8A15A", accessory: "necklace" }) },
  { id: "rookie", label: "The Rookie", avatar: A({ body: "slim", skin: 0, head: "round", eyes: "round", eyeColor: "#4B6A8C", brows: "raised", mouth: "smile", extras: "freckles", hair: "curly", hairColor: "#B44A2A", hat: "cap", outfit: "hoodie", outfitColor: "#2F4A6B", accentColor: "#F1E6D0", accessory: "none" }) },
  { id: "shark", label: "The Shark", avatar: A({ body: "regular", skin: 6, head: "oval", eyes: "sharp", eyeColor: "#2B2B2B", brows: "angry", mouth: "flat", extras: "none", hair: "bald", hairColor: "#1F1A17", hat: "none", outfit: "suit", outfitColor: "#2F6E57", accentColor: "#1C1418", accessory: "sunglasses" }) },
  { id: "grandma", label: "Lucky Nan", avatar: A({ body: "regular", skin: 1, head: "pear", eyes: "happy", eyeColor: "#4E7A4E", brows: "soft", mouth: "smile", extras: "blush", hair: "bun", hairColor: "#E9E2D6", hat: "none", outfit: "sweater", outfitColor: "#7A3E6A", accentColor: "#F1E6D0", accessory: "glasses" }) },
  { id: "cowboy", label: "Tex", avatar: A({ body: "broad", skin: 3, head: "square", eyes: "sleepy", eyeColor: "#7A5A3A", brows: "bold", mouth: "smirk", extras: "moustache", hair: "side", hairColor: "#6A4A2E", hat: "cowboy", outfit: "waistcoat", outfitColor: "#8A6A3A", accentColor: "#6B2E2A", accessory: "none" }) },
  { id: "tourist", label: "Tourist", avatar: A({ body: "regular", skin: 2, head: "round", eyes: "round", eyeColor: "#4B6A8C", brows: "raised", mouth: "grin", extras: "blush", hair: "afro", hairColor: "#1F1A17", hat: "visor", outfit: "hawaiian", outfitColor: "#4A6A7A", accentColor: "#E5584F", accessory: "sunglasses" }) },
  { id: "magician", label: "The Magician", avatar: A({ body: "slim", skin: 5, head: "oval", eyes: "sharp", eyeColor: "#6E4E8C", brows: "raised", mouth: "smirk", extras: "none", hair: "long", hairColor: "#1F1A17", hat: "tophat", outfit: "suit", outfitColor: "#7A3E6A", accentColor: "#C8A15A", accessory: "earrings" }) },
  { id: "punk", label: "Punk", avatar: A({ body: "slim", skin: 0, head: "pear", eyes: "sharp", eyeColor: "#4E7A4E", brows: "angry", mouth: "grin", extras: "none", hair: "mohawk", hairColor: "#2E6B5A", hat: "none", outfit: "hoodie", outfitColor: "#3A3A44", accentColor: "#E5584F", accessory: "earrings" }) },
  { id: "professor", label: "Professor", avatar: A({ body: "regular", skin: 7, head: "square", eyes: "round", eyeColor: "#3B2A1E", brows: "soft", mouth: "flat", extras: "beard", hair: "buzz", hairColor: "#9A9A9A", hat: "none", outfit: "sweater", outfitColor: "#2F4A6B", accentColor: "#B8B0A0", accessory: "glasses" }) },
];

const pick = <T>(xs: readonly T[], random: () => number) => xs[Math.floor(random() * xs.length) % xs.length];

export function randomAvatar(random: () => number = Math.random): Avatar {
  return {
    body: pick(BODY, random),
    skin: Math.floor(random() * SKIN_TONES.length) % SKIN_TONES.length,
    head: pick(HEAD, random),
    eyes: pick(EYES, random),
    eyeColor: pick(EYE_COLORS, random),
    brows: pick(BROWS, random),
    mouth: pick(MOUTH, random),
    extras: pick(EXTRAS, random),
    hair: pick(HAIR, random),
    hairColor: pick(HAIR_COLORS, random),
    hat: random() < 0.45 ? "none" : pick(HAT, random),
    outfit: pick(OUTFIT, random),
    outfitColor: pick(OUTFIT_COLORS, random),
    accentColor: pick(OUTFIT_COLORS, random),
    accessory: random() < 0.4 ? "none" : pick(ACCESSORY, random),
  };
}
