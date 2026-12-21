// The sound engine (plan 3.2–3.4). Howler.js plays one sprite of every short effect plus two loops
// (rain on the ambience bus, the jazz trio on the music bus). The decisions (what a sound is made of,
// levels by pot size, variants, voice caps, the saved mix) are pure, in mixer.ts. A compressor on the
// master output keeps stacked sounds (an all-in with chips flying) from clipping. If the files can't
// load, every sound falls back to the synthesizer (synth.ts), so the game is never silent.
import { Howl, Howler } from "howler";
import { SPRITE } from "./sprite";
import { busGain, heatLevels, jitterRate, parseMix, pickVariant, recipe, Voices, type Layer, type Mix, type Sfx, type SynthLayer } from "./mixer";
import { fallback, knock, thump } from "./synth";

export type { Bus, Mix, Sfx } from "./mixer";

const BASE = "/assets/sfx/";
const KEYS = Object.keys(SPRITE);
const MIX_KEY = "vr:mix";

let mix: Mix = parseMix(localStorage.getItem(MIX_KEY), localStorage.getItem("vr:vol"));
const listeners = new Set<(m: Mix) => void>();

let unlocked = false;
let sprite: Howl | null = null;
let spriteOk = false;
let rain: Howl | null = null;
let rainId: number | null = null;
let music: Howl | null = null;
let musicId: number | null = null;
let synthBus: GainNode | null = null;
let heat = 0;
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
  startLoops();
  scheduleGlass();
}

/** Start (or re-level) the rain and the music. Music only loads once its slider is above zero. */
function startLoops() {
  const lv = heatLevels(heat);
  const rainVol = busGain(mix, "ambience") * lv.ambience;
  if (!rain && rainVol > 0) {
    rain = new Howl({ src: [BASE + "rain.ogg", BASE + "rain.mp3"], loop: true, volume: 0 });
    rain.once("load", () => {
      rainId = rain!.play();
      rain!.fade(0, busGain(mix, "ambience") * heatLevels(heat).ambience, 3000, rainId);
    });
  } else if (rain && rainId !== null) rain.volume(rainVol, rainId);

  const musicVol = busGain(mix, "music") * lv.music;
  if (!music && musicVol > 0) {
    music = new Howl({ src: [BASE + "music.ogg", BASE + "music.mp3"], loop: true, volume: 0 });
    music.once("load", () => {
      musicId = music!.play();
      music!.fade(0, busGain(mix, "music") * heatLevels(heat).music, 4000, musicId);
    });
  } else if (music && musicId !== null) music.volume(musicVol, musicId);
}

/** Now and then, a glass clinks at the bar (ambience bus). */
function scheduleGlass() {
  setTimeout(() => {
    const v = busGain(mix, "ambience");
    if (v > 0 && spriteOk && !document.hidden) playLayer({ prefix: "glass", gain: 0.12 * v, delay: 0, spread: 0.08, group: "ui" }, true);
    scheduleGlass();
  }, 25_000 + Math.random() * 50_000);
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

function playLayer(l: Layer, ambience = false) {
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
    s.volume(ambience ? l.gain : l.gain * busGain(mix, "effects"), id);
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
  if (!unlocked || mix.muted || busGain(mix, "effects") <= 0) return;
  init();
  if (!spriteOk) {
    const out = synthOut();
    if (out) fallback(out.c, out.dest, name, size);
    return;
  }
  for (const layer of recipe(name, size)) {
    if ("synth" in layer) {
      const out = synthOut();
      if (!out) continue;
      const l = layer as SynthLayer;
      (l.synth === "knock" ? knock : thump)(out.c, out.dest, l.gain);
    } else playLayer(layer);
  }
}

/** How hot the table is, 0..1 (the pot's `potWeight`): the trio comes forward, the rain steps back. */
export function setHeat(h: number) {
  if (Math.abs(h - heat) < 0.02) return;
  heat = h;
  const lv = heatLevels(h);
  if (music && musicId !== null) music.fade(music.volume(musicId) as number, busGain(mix, "music") * lv.music, 1500, musicId);
  if (rain && rainId !== null) rain.fade(rain.volume(rainId) as number, busGain(mix, "ambience") * lv.ambience, 1500, rainId);
}

export const getMix = (): Mix => mix;

/** Change the mix (sliders, mute); saved on this device and applied at once. */
export function setMix(patch: Partial<Mix>) {
  mix = { ...mix, ...patch };
  localStorage.setItem(MIX_KEY, JSON.stringify(mix));
  if (sprite) {
    Howler.mute(mix.muted);
    if (synthBus) synthBus.gain.value = busGain(mix, "effects");
    startLoops();
  }
  for (const fn of listeners) fn(mix);
}

export function onMix(fn: (m: Mix) => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
