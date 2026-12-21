// Placeholder sounds, synthesized with Web Audio so the game has feedback before the CC0 sample
// packs are added (docs/plan.md step 1). Every sound gets a little random pitch so repeats
// don't grate. Swap `play` internals for samples later; callers stay the same.

export type Sfx = "card" | "flip" | "chip" | "chips" | "check" | "fold" | "allin" | "win" | "turn" | "tick" | "click" | "pop";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let volume = Number(localStorage.getItem("vr:vol") ?? "0.7");

function audio() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

// Browsers only allow audio after a user gesture.
if (typeof window !== "undefined") {
  const unlock = () => audio();
  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });
}

export function setVolume(v: number) {
  volume = v;
  localStorage.setItem("vr:vol", String(v));
  if (master) master.gain.value = v;
}
export const getVolume = () => volume;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function burst(at: number, dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = "bandpass") {
  const c = ctx!;
  const src = c.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = rnd(0.9, 1.1);
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
  src.connect(f).connect(g).connect(master!);
  src.start(at, Math.random() * 0.5, dur + 0.05);
}

function tone(at: number, dur: number, freq: number, gain: number, type: OscillatorType = "sine", slideTo?: number) {
  const c = ctx!;
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
  o.connect(g).connect(master!);
  o.start(at);
  o.stop(at + dur + 0.05);
}

/** @param size 0..1 scales weight (bigger bets clack heavier). */
export function play(name: Sfx, size = 0.3) {
  if (volume <= 0) return;
  const c = audio();
  if (c.state !== "running") return;
  const t = c.currentTime + 0.005;
  switch (name) {
    case "card":
      burst(t, 0.07, rnd(2600, 3400), 0.8, 0.5);
      burst(t + 0.01, 0.05, 900, 1.2, 0.25);
      break;
    case "flip":
      burst(t, 0.09, rnd(3800, 4600), 1.5, 0.3);
      break;
    case "chip": {
      const n = 2 + Math.round(size * 3);
      for (let i = 0; i < n; i++) {
        const at = t + i * rnd(0.025, 0.05);
        tone(at, 0.05, rnd(3200, 4200) - size * 900, 0.12, "triangle");
        burst(at, 0.03, rnd(5000, 6500), 3, 0.18);
      }
      break;
    }
    case "chips": {
      for (let i = 0; i < 9; i++) {
        const at = t + i * rnd(0.03, 0.07);
        tone(at, 0.06, rnd(2800, 4000), 0.1, "triangle");
        burst(at, 0.03, rnd(4500, 6500), 3, 0.15);
      }
      break;
    }
    case "check":
      burst(t, 0.06, 420, 4, 0.7, "lowpass");
      burst(t + 0.11, 0.06, 400, 4, 0.6, "lowpass");
      break;
    case "fold":
      burst(t, 0.12, 2200, 0.7, 0.25, "highpass");
      break;
    case "allin":
      tone(t, 0.5, 110, 0.55, "sine", 48);
      burst(t, 0.25, 180, 1, 0.4, "lowpass");
      break;
    case "win": {
      const notes = [523, 659, 784, 1047];
      notes.forEach((f, i) => tone(t + i * 0.08, 0.45, f, 0.13, "triangle"));
      break;
    }
    case "turn":
      tone(t, 0.35, 880, 0.12, "sine");
      tone(t + 0.09, 0.4, 1320, 0.08, "sine");
      break;
    case "tick":
      tone(t, 0.03, 1800, 0.08, "square");
      break;
    case "click":
      tone(t, 0.04, 1200, 0.07, "triangle");
      break;
    case "pop":
      tone(t, 0.12, 500, 0.15, "sine", 900);
      break;
  }
}
