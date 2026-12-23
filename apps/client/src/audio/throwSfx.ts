// Synthesized sounds for throwables (decision 81): a whoosh when one leaves a seat, and a sound of its
// own when it lands (wet splat, egg crack, quack, explosion...). Pure Web Audio, no sample files, played
// on the effects bus through sfx.ts `playSynth` so the mixer's sliders and mute apply.
import type { THROWABLES } from "@poker/protocol";
import { playSynth } from "./sfx";
import { burst, noiseBuffer, tone } from "./synth";

type Throwable = (typeof THROWABLES)[number];

type Ctx = AudioContext;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Filtered noise whose filter sweeps from f0 to f1: whooshes, hisses, swishes. */
function sweep(c: Ctx, dest: AudioNode, at: number, dur: number, f0: number, f1: number, q: number, gain: number, type: BiquadFilterType = "bandpass") {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, at);
  f.frequency.exponentialRampToValueAtTime(f1, at + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0008, at);
  g.gain.exponentialRampToValueAtTime(gain, at + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
  src.connect(f).connect(g).connect(dest);
  src.start(at);
  src.stop(at + dur + 0.05);
}

/** An oscillator with vibrato (an LFO on its pitch) through a filter: quacks, buzzing, raspberries. */
function warble(
  c: Ctx,
  dest: AudioNode,
  at: number,
  dur: number,
  o: { freq: number; to?: number; type: OscillatorType; lfo: number; depth: number; filter: number; q: number; gain: number; ftype?: BiquadFilterType },
) {
  const osc = c.createOscillator();
  osc.type = o.type;
  osc.frequency.setValueAtTime(o.freq, at);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + dur);
  const lfo = c.createOscillator();
  lfo.frequency.value = o.lfo;
  const depth = c.createGain();
  depth.gain.value = o.depth;
  lfo.connect(depth).connect(osc.frequency);
  const f = c.createBiquadFilter();
  f.type = o.ftype ?? "bandpass";
  f.frequency.value = o.filter;
  f.Q.value = o.q;
  const g = c.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(o.gain, at + 0.015);
  g.gain.setValueAtTime(o.gain, at + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
  osc.connect(f).connect(g).connect(dest);
  for (const n of [osc, lfo]) {
    n.start(at);
    n.stop(at + dur + 0.05);
  }
}

const quack = (c: Ctx, d: AudioNode, at: number, gain = 0.5) =>
  warble(c, d, at, 0.16, { freq: rnd(560, 620), to: 380, type: "sawtooth", lfo: 32, depth: 25, filter: 1150, q: 3.5, gain });

const plip = (c: Ctx, d: AudioNode, at: number) => tone(c, d, at, 0.06, rnd(700, 900), 0.08, "sine", rnd(1500, 1900));

function wetSplat(c: Ctx, d: AudioNode, t: number, size = 1) {
  burst(c, d, t, 0.28 * size, 900, 0.8, 0.9 * size, "lowpass");
  burst(c, d, t + 0.01, 0.12, 2400, 1.2, 0.35, "bandpass");
  tone(c, d, t, 0.18, 320, 0.3 * size, "sine", 70);
  for (let i = 0; i < 3; i++) plip(c, d, t + 0.18 + i * rnd(0.09, 0.15));
}

function sparkle(c: Ctx, d: AudioNode, t: number, n: number, base = 1400) {
  const notes = [1, 1.25, 1.5, 2, 2.5, 3];
  for (let i = 0; i < n; i++) {
    const f = base * notes[Math.floor(Math.random() * notes.length)];
    tone(c, d, t + i * rnd(0.04, 0.08), 0.3, f, 0.05, "sine");
  }
}

/** The sound of a throw leaving the hand. Bombs hiss their fuse the whole way; ducks complain. */
export function throwLaunch(item: Throwable, flight: number) {
  playSynth((c, d) => {
    const t = c.currentTime + 0.005;
    const heavy = item === "pie" || item === "bomb" || item === "fish";
    sweep(c, d, t, Math.min(0.5, flight * 0.6), heavy ? 500 : 900, heavy ? 1500 : 2800, 1.4, 0.35);
    if (item === "bomb") sweep(c, d, t, flight, 5200, 6800, 2.5, 0.08, "highpass");
    if (item === "duck") quack(c, d, t + 0.05, 0.3);
    if (item === "kiss" || item === "rose") sparkle(c, d, t, 3, 1800);
  });
}

/** The sound of a throw landing on its target. */
export function throwImpact(item: Throwable) {
  playSynth((c, d) => {
    const t = c.currentTime + 0.005;
    switch (item) {
      case "tomato":
        wetSplat(c, d, t);
        break;
      case "egg":
        burst(c, d, t, 0.03, 3200, 8, 0.8);
        burst(c, d, t + 0.035, 0.025, 2600, 8, 0.6);
        wetSplat(c, d, t + 0.05, 0.6);
        break;
      case "pie":
        burst(c, d, t, 0.4, 650, 0.7, 1.1, "lowpass");
        tone(c, d, t, 0.35, 160, 0.4, "sine", 50);
        // a little cartoon "boing" from the tin
        warble(c, d, t + 0.12, 0.4, { freq: 300, to: 520, type: "triangle", lfo: 14, depth: 40, filter: 2000, q: 0.7, gain: 0.12, ftype: "lowpass" });
        break;
      case "poop":
        burst(c, d, t, 0.22, 500, 0.8, 0.9, "lowpass");
        // the raspberry
        warble(c, d, t + 0.08, 0.55, { freq: 95, to: 70, type: "sawtooth", lfo: 22, depth: 30, filter: 420, q: 1.2, gain: 0.55, ftype: "lowpass" });
        // flies move in
        warble(c, d, t + 0.5, 1.4, { freq: 230, type: "sawtooth", lfo: 7, depth: 35, filter: 900, q: 4, gain: 0.05 });
        warble(c, d, t + 0.7, 1.2, { freq: 260, type: "sawtooth", lfo: 9, depth: 40, filter: 1000, q: 4, gain: 0.04 });
        break;
      case "snowball":
        burst(c, d, t, 0.35, 1600, 0.6, 0.7);
        burst(c, d, t, 0.15, 4500, 1, 0.3, "highpass");
        sparkle(c, d, t + 0.1, 3, 2600);
        break;
      case "fish":
        burst(c, d, t, 0.05, 1800, 0.6, 1.2, "highpass");
        burst(c, d, t, 0.12, 400, 1, 0.6, "lowpass");
        for (let i = 0; i < 3; i++) burst(c, d, t + 0.25 + i * 0.17, 0.05, 700, 1.5, 0.35 - i * 0.08, "lowpass");
        for (let i = 0; i < 2; i++) plip(c, d, t + 0.1 + i * 0.12);
        break;
      case "bomb":
        burst(c, d, t, 1.1, 260, 0.7, 1.4, "lowpass");
        burst(c, d, t, 0.3, 1400, 0.5, 0.6);
        tone(c, d, t, 0.8, 90, 0.7, "sine", 30);
        for (let i = 0; i < 6; i++) burst(c, d, t + 0.15 + i * rnd(0.05, 0.12), 0.03, rnd(2000, 4500), 3, 0.25);
        break;
      case "duck":
        quack(c, d, t, 0.5);
        quack(c, d, t + 0.2, 0.45);
        quack(c, d, t + 0.42, 0.35);
        break;
      case "rose":
        [784, 988, 1175, 1568].forEach((f, i) => tone(c, d, t + i * 0.09, 0.6, f, 0.08, "sine"));
        sparkle(c, d, t + 0.35, 4, 2000);
        break;
      case "kiss":
        tone(c, d, t, 0.12, 500, 0.25, "sine", 1500);
        burst(c, d, t + 0.11, 0.03, 2500, 4, 0.5);
        [880, 1109, 1319].forEach((f, i) => tone(c, d, t + 0.25 + i * 0.08, 0.4, f, 0.06, "triangle"));
        break;
      case "chip":
        for (let i = 0; i < 4; i++) {
          const at = t + [0, 0.16, 0.27, 0.34][i];
          tone(c, d, at, 0.12, rnd(3600, 4200), 0.16 - i * 0.03, "triangle");
          burst(c, d, at, 0.03, 6000, 3, 0.22 - i * 0.04);
        }
        sparkle(c, d, t + 0.1, 3, 2400);
        break;
      case "confetti":
        burst(c, d, t, 0.06, 2500, 0.5, 1.1, "highpass");
        tone(c, d, t, 0.08, 220, 0.4, "sine", 90);
        // party horn
        warble(c, d, t + 0.08, 0.45, { freq: 420, to: 470, type: "sawtooth", lfo: 11, depth: 12, filter: 1300, q: 2, gain: 0.16 });
        sparkle(c, d, t + 0.1, 7, 1600);
        break;
    }
  });
}
