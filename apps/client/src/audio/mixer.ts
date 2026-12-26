// The mixing decisions, pure (no Howler, no Web Audio) so they are unit-tested (test/audio.test.ts):
// what each game sound is made of, how loud it plays for a given pot size, which recorded variant
// plays, voice caps so stacked sounds never clip, and the per-device mix (two buses + mute).
// There is no background loop (players talk over the table): only effects and short music cues.

export type Sfx =
  | "card" | "flip" | "fold" | "shuffle" | "chip" | "chips" | "check" | "allin" | "win" | "river"
  | "turn" | "tick" | "click" | "pop" | "sting";
/** effects: every action sound. music: the short jingle cues (new hand, river, all-in, the win). */
export type Bus = "effects" | "music";
/** Voice groups, each with its own cap (see CAPS). */
export type Group = "card" | "chip" | "ui" | "cue" | "fun";

/** One sample to play: a sprite key prefix ("deal" picks deal_1..deal_7), level, delay, pitch spread and bus. */
export type Layer = { prefix: string; gain: number; delay: number; spread: number; group: Group; bus: Bus };
/** A sound made by the synthesizer instead of a sample: the low thump under an all-in, the rank sting. */
export type SynthLayer = { synth: "thump"; gain: number } | { synth: "sting"; gain: number; tier: number };
export type Recipe = (Layer | SynthLayer)[];

/** Most voices per group at once, and in total; the oldest is cut when a new one would pass the cap. */
export const CAPS: Record<Group, number> = { card: 4, chip: 6, ui: 3, cue: 1, fun: 4 };
export const TOTAL_CAP = 12;

const L = (prefix: string, gain: number, group: Group, delay = 0, spread = 0.05): Layer => ({ prefix, gain, delay, spread, group, bus: "effects" });
/** A music cue: no pitch jitter (it would put the jingle out of tune). */
const cue = (prefix: string, gain: number, delay = 0): Layer => ({ prefix, gain, delay, spread: 0, group: "cue", bus: "music" });
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/**
 * What a sound is made of. `size` 0..1 is its weight: the share of the pot for a bet, or how big
 * the pot is for gathers, all-ins and wins (`potWeight`). Routine blinds and folds stay quiet.
 */
export function recipe(name: Sfx, size = 0.3): Recipe {
  const s = clamp01(size);
  switch (name) {
    case "card": // a crisp slide across the felt
      return [L("deal", 0.32, "card", 0, 0.04)];
    case "flip": // a paper flick and the card snapping down face up
      return [L("flip", 0.5, "card", 0, 0.03)];
    case "fold": // cards flicked away onto the muck: quiet
      return [L("fold", 0.26, "card", 0, 0.04)];
    case "shuffle": // the riffle, and a two-note sax pickup: a new hand
      return [L("shuffle", 0.22, "card", 0, 0.02), cue("cuestart", 0.3, 0.15)];
    case "check": // two knuckle raps on the rail
      return [L("knock", 0.55, "ui", 0, 0.04)];
    case "chip":
      // Blinds and tiny bets: one chip laid down, quietly. Real bets: a stack set down, heavier with
      // size; big ones clack against the stacks already out.
      if (s < 0.15) return [L("lay", 0.22, "chip")];
      return s < 0.6
        ? [L("stack", 0.3 + 0.4 * s, "chip")]
        : [L("stack", 0.3 + 0.4 * s, "chip"), L("collide", 0.3 * s, "chip", 0.06)];
    case "chips": {
      // Pot gathers and awards: more stacks landing for a bigger pot, slightly staggered.
      const n = 1 + Math.round(s * 3);
      return Array.from({ length: n }, (_, i) => L("stack", (0.3 + 0.3 * s) * (i ? 0.45 : 1), "chip", i * 0.055, 0.06));
    }
    case "allin":
      return [L("collide", 0.6, "chip"), L("collide", 0.45, "chip", 0.045), { synth: "thump", gain: 0.25 + 0.35 * s }, cue("cueallin", 0.3 + 0.2 * s, 0.05)];
    case "win":
      // A sax line rising to the home note; a big pot (or a big hand) doubles it on strings.
      return s >= 0.6 ? [cue("cuebigwin", 0.55 + 0.15 * s)] : [cue("cuewin", 0.4 + 0.2 * s)];
    case "river": // a soft rising pluck before the last card
      return [cue("cueriver", 0.25)];
    case "turn":
      return [L("turn", 0.5, "ui", 0, 0)];
    case "tick":
      return [L("tick", 0.3, "ui", 0, 0.02)];
    case "click":
      return [L("click", 0.28, "ui", 0, 0.03)];
    case "pop":
      return [L("pop", 0.34, "ui", 0, 0.06)];
    case "sting": // a hand turned up at showdown: `size` is its tier / 9 (handTier)
      return [{ synth: "sting", gain: 1, tier: Math.round(s * 9) }];
  }
}

/** A major pentatonic run from C5: rarer hands climb higher. */
const STING_SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];

export interface StingNote {
  /** Seconds after the sting starts. */
  at: number;
  freq: number;
  dur: number;
  gain: number;
}

/**
 * The rank sting played as a hand is turned up (J.5, pair < quads): nothing for high card, then a
 * short bell run whose length, top note and ring grow with the tier (0..9); a full house and better
 * add a shimmer an octave above the top note.
 */
export function stingNotes(tier: number): StingNote[] {
  const k = Math.max(0, Math.min(9, Math.round(tier)));
  if (k === 0) return [];
  const count = 1 + Math.ceil(k / 2);
  const gain = 0.06 + 0.012 * k;
  const dur = 0.35 + 0.05 * k;
  const notes: StingNote[] = [];
  for (let i = 0; i < count; i++) {
    // Evenly from the bottom of the scale up to the tier's own note.
    const idx = Math.round((i * k) / (count - 1));
    notes.push({ at: i * 0.065, freq: STING_SCALE[idx], dur, gain: gain * (i === count - 1 ? 1 : 0.7) });
  }
  if (k >= 6) {
    const top = notes[notes.length - 1];
    notes.push({ at: top.at + 0.03, freq: top.freq * 2, dur: dur * 1.3, gain: gain * 0.45 });
  }
  return notes;
}

/** How big a pot is, 0..1, on a log scale of big blinds: 1 bb → 0, 10 bb → ~0.43, 100 bb → ~0.87, 200+ → 1. */
export function potWeight(amount: number, bigBlind: number): number {
  if (amount <= 0 || bigBlind <= 0) return 0;
  return clamp01(Math.log10(Math.max(1, amount / bigBlind)) / Math.log10(200));
}

/** Pick a variant of `prefix` among the sprite keys, never the one that played last (when there is a choice). */
export function pickVariant(prefix: string, keys: readonly string[], last: string | undefined, rnd: () => number): string | null {
  const options = keys.filter((k) => k.startsWith(prefix + "_"));
  if (!options.length) return null;
  const fresh = options.length > 1 ? options.filter((k) => k !== last) : options;
  return fresh[Math.min(fresh.length - 1, Math.floor(rnd() * fresh.length))];
}

/** A random playback rate around 1 (pitch jitter so repeats don't grate). */
export const jitterRate = (spread: number, rnd: () => number) => 1 + (rnd() * 2 - 1) * spread;

/** Tracks live voices; `admit` says which old voices to cut so a new one fits the caps. */
export class Voices {
  private live: { id: number; group: Group; at: number }[] = [];
  admit(group: Group, at: number): number[] {
    const cut: number[] = [];
    const inGroup = this.live.filter((v) => v.group === group);
    if (inGroup.length >= CAPS[group]) cut.push(inGroup[0].id);
    const rest = this.live.filter((v) => !cut.includes(v.id));
    if (rest.length >= TOTAL_CAP) cut.push(rest[0].id);
    this.live = this.live.filter((v) => !cut.includes(v.id));
    return cut;
  }
  add(id: number, group: Group, at: number) {
    this.live.push({ id, group, at });
  }
  end(id: number) {
    this.live = this.live.filter((v) => v.id !== id);
  }
  get count() {
    return this.live.length;
  }
}

/** The mix, saved per device. */
export type Mix = Record<Bus, number> & { muted: boolean };
export const DEFAULT_MIX: Mix = { effects: 0.8, music: 0.5, muted: false };

/** Read a saved mix; anything missing or broken falls back to the default. `legacy` is the old single volume. */
export function parseMix(saved: string | null, legacy: string | null): Mix {
  const mix = { ...DEFAULT_MIX };
  const n = legacy === null ? NaN : Number(legacy);
  if (Number.isFinite(n)) mix.effects = clamp01(n);
  try {
    const o = saved ? JSON.parse(saved) : null;
    if (o && typeof o === "object") {
      for (const b of ["effects", "music"] as const) if (typeof o[b] === "number" && Number.isFinite(o[b])) mix[b] = clamp01(o[b]);
      if (typeof o.muted === "boolean") mix.muted = o.muted;
    }
  } catch {
    /* keep the defaults */
  }
  return mix;
}

export const busGain = (mix: Mix, bus: Bus) => (mix.muted ? 0 : mix[bus]);
