// The sound engine (plan 3.2–3.5). Howler.js plays one sprite holding every effect and the short music
// cues (no background loop: players talk over the table). The decisions (what a sound is made of,
// levels by pot size, variants, voice caps, the saved mix) are pure, in mixer.ts. A compressor on the
// master output keeps stacked sounds (an all-in with chips flying) from clipping. If the files can't
// load, every sound falls back to the synthesizer (synth.ts), so the game is never silent.
import { Howl, Howler } from "howler";
import { EMOTE_SPRITE } from "./emoteSprite";
import { SPRITE } from "./sprite";
import { busGain, jitterRate, parseMix, pickVariant, recipe, Voices, type Layer, type Mix, type Sfx, type SynthLayer } from "./mixer";
import { fallback, sting, thump } from "./synth";

export type { Bus, Mix, Sfx } from "./mixer";

const BASE = "/assets/sfx/";
const KEYS = Object.keys(SPRITE);
const EMOTE_KEYS = Object.keys(EMOTE_SPRITE);
const MIX_KEY = "vr:mix";

let mix: Mix = parseMix(localStorage.getItem(MIX_KEY), localStorage.getItem("vr:vol"));
const listeners = new Set<(m: Mix) => void>();

let unlocked = false;
let sprite: Howl | null = null;
let spriteOk = false;
/** Emote and throwable clips: a second file, loaded alongside, so the table sounds never wait for it. */
let emotes: Howl | null = null;
let emotesOk = false;
let synthBus: GainNode | null = null;
const voices = new Voices();
const lastVariant = new Map<string, string>();

/** Effects-bus node for the synthesizer, after Howler's master (and so through the compressor). */
function synthOut(): { c: AudioContext; dest: AudioNode } | null {
  const c = Howler.ctx;
  if (!c || !Howler.usingWebAudio) return null;
  if (!synthBus) {
    synthBus = c.createGain();
    synthBus.connect(Howler.masterGain);
  }
  synthBus.gain.value = busGain(mix, "effects");
  return { c, dest: synthBus };
}

function init() {
  if (sprite) return;
  sprite = new Howl({
    src: [BASE + "sfx.ogg", BASE + "sfx.mp3"],
    sprite: Object.fromEntries(Object.entries(SPRITE).map(([k, [a, d]]) => [k, [a, d] as [number, number]])),
    pool: 16,
    onload: () => (spriteOk = true),
    onloaderror: () => (spriteOk = false),
  });
  emotes = new Howl({
    src: [BASE + "emotes.ogg", BASE + "emotes.mp3"],
    sprite: Object.fromEntries(Object.entries(EMOTE_SPRITE).map(([k, [a, d]]) => [k, [a, d] as [number, number]])),
    pool: 6,
    onload: () => (emotesOk = true),
    onloaderror: () => (emotesOk = false),
  });
  sprite.on("end", (id: number) => voices.end(id));
  sprite.on("stop", (id: number) => voices.end(id));
  // Master compressor: Howler's master gain -> compressor -> speakers.
  const c = Howler.ctx;
  if (c && Howler.usingWebAudio) {
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 10;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.25;
    Howler.masterGain.disconnect();
    Howler.masterGain.connect(comp).connect(c.destination);
  }
  Howler.mute(mix.muted);
}

// Browsers only allow audio after a user gesture: load and start everything then.
if (typeof window !== "undefined") {
  const unlock = () => {
    unlocked = true;
    init();
  };
  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });
}

function playLayer(l: Layer) {
  const s = sprite!;
  const key = pickVariant(l.prefix, KEYS, lastVariant.get(l.prefix), Math.random);
  if (!key) return;
  lastVariant.set(l.prefix, key);
  const go = () => {
    for (const id of voices.admit(l.group, performance.now())) {
      s.fade(s.volume(id) as number, 0, 25, id);
      setTimeout(() => s.stop(id), 30);
    }
    const id = s.play(key);
    s.volume(l.gain * busGain(mix, l.bus), id);
    s.rate(jitterRate(l.spread, Math.random), id);
    voices.add(id, l.group, performance.now());
  };
  if (l.delay > 0) setTimeout(go, l.delay * 1000);
  else go();
}

/**
 * Play a game sound. `size` 0..1 is its weight (share of the pot for a bet, `potWeight` of the pot
 * for gathers, all-ins and wins); see mixer.ts `recipe`.
 */
export function play(name: Sfx, size = 0.3) {
  if (!unlocked || mix.muted) return;
  init();
  if (!spriteOk) {
    if (busGain(mix, "effects") <= 0) return;
    const out = synthOut();
    if (out) fallback(out.c, out.dest, name, size);
    return;
  }
  for (const layer of recipe(name, size)) {
    if ("synth" in layer) {
      const out = synthOut();
      if (!out) continue;
      const sl = layer as SynthLayer;
      if (sl.synth === "sting") sting(out.c, out.dest, sl.tier, sl.gain);
      else thump(out.c, out.dest, sl.gain);
    } else if (busGain(mix, layer.bus) > 0) playLayer(layer);
  }
}

export const getMix = (): Mix => mix;

/** Change the mix (sliders, mute); saved on this device and applied at once. */
export function setMix(patch: Partial<Mix>) {
  mix = { ...mix, ...patch };
  localStorage.setItem(MIX_KEY, JSON.stringify(mix));
  if (sprite) {
    Howler.mute(mix.muted);
    if (synthBus) synthBus.gain.value = busGain(mix, "effects");
  }
  for (const fn of listeners) fn(mix);
}

export function onMix(fn: (m: Mix) => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

const fun = new Voices();

/**
 * Play a clip of the emotes sprite ("dab" picks dab_1, "laugh" one of its two). False when the file isn't
 * there (yet), so the caller can fall back; true when it played or was rightly silent.
 */
export function playClip(prefix: string, gain: number, spread = 0.03): boolean {
  if (!unlocked || mix.muted) return true;
  init();
  if (!emotes || !emotesOk) return false;
  const level = gain * busGain(mix, "effects");
  const key = pickVariant(prefix, EMOTE_KEYS, lastVariant.get(prefix), Math.random);
  if (!key) return false;
  if (level <= 0) return true;
  lastVariant.set(prefix, key);
  const h = emotes;
  const now = performance.now();
  for (const old of fun.admit("fun", now)) {
    h.fade(h.volume(old) as number, 0, 40, old);
    setTimeout(() => h.stop(old), 50);
  }
  const id = h.play(key);
  h.volume(level, id);
  h.rate(jitterRate(spread, Math.random), id);
  fun.add(id, "fun", now);
  h.once("end", () => fun.end(id), id);
  return true;
}

/**
 * Play a synthesized one-off on the effects bus (throwable whooshes and impacts, audio/throwSfx.ts).
 * Silent until the first gesture, when muted, or when the effects slider is at zero.
 */
export function playSynth(fn: (c: AudioContext, dest: AudioNode) => void) {
  if (!unlocked || mix.muted) return;
  init();
  if (busGain(mix, "effects") <= 0) return;
  const out = synthOut();
  if (out) fn(out.c, out.dest);
}
