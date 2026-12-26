// Emote and throwable sounds (F47): recorded clips from the emotes sprite (tools/audio/emote_prep.py), all
// levelled alike, so the gains here are the mix. Until the sprite has loaded, or if it can't, emotes fall
// back to the old pop and throws to the synthesizer (throwSfx.ts), so nothing is ever silent.
import type { EMOTES, THROWABLES } from "@poker/protocol";
import { play, playClip } from "./sfx";
import { throwImpact, throwLaunch } from "./throwSfx";

type Emote = (typeof EMOTES)[number];
type Throwable = (typeof THROWABLES)[number];

/** Emotes that carry (a scream, a horn) sit lower than the soft ones; anything not listed plays at 0.42. */
const EMOTE_GAIN: Partial<Record<Emote, number>> = { shock: 0.3, cry: 0.32, clown: 0.34, thumbs: 0.32, money: 0.36, clap: 0.36, dab: 0.55, lgtv: 0.52 };

export function emoteSound(emote: Emote) {
  if (!playClip(emote, EMOTE_GAIN[emote] ?? 0.42)) play("pop");
}

/** How long the dive clip runs before the crash, s (THROW_STYLE.plane.time must match). */
export const DIVE_S = 2.1;

/** Clip a throwable leaves with; everything else gets a plain whoosh. */
const LAUNCH: Partial<Record<Throwable, string>> = { bomb: "fuse", plane: "dive" };
/** Clip it lands with, when it isn't named after the item. */
const LAND: Partial<Record<Throwable, string>> = { plane: "crash" };

export function launchSound(item: Throwable, flight: number) {
  const own = LAUNCH[item];
  const ok = own ? playClip(own, own === "dive" ? 0.45 : 0.3, 0) : playClip("whoosh", 0.35);
  if (!ok) throwLaunch(item, flight);
}

export function landSound(item: Throwable) {
  const loud = item === "bomb" || item === "plane";
  if (!playClip(LAND[item] ?? item, loud ? 0.75 : 0.5)) throwImpact(item);
}

/** Every clip prefix the game asks for (checked against the sprite in test/throws.test.ts). */
export const clipFor = (kind: Emote | Throwable): string[] => [LAUNCH[kind as Throwable] ?? "whoosh", LAND[kind as Throwable] ?? kind];
