// Synthesized sounds (Web Audio). Used for the low thump under an all-in, and as the fail-safe for
// every sound when the sample files can't load (art-direction.md hard rule 6). Everything plays
// into `dest`, the effects bus.
import { stingNotes, type Sfx } from "./mixer";

let noise: AudioBuffer | null = null;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function noiseBuffer(c: BaseAudioContext) {
  if (!noise || noise.sampleRate !== c.sampleRate) {
    noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noise;
}

export function burst(c: BaseAudioContext, dest: AudioNode, at: number, dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = "bandpass") {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  src.playbackRate.value = rnd(0.9, 1.1);
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
  src.connect(f).connect(g).connect(dest);
  src.start(at, Math.random() * 0.5, dur + 0.05);
}

export function tone(c: BaseAudioContext, dest: AudioNode, at: number, dur: number, freq: number, gain: number, type: OscillatorType = "sine", slideTo?: number) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
  o.connect(g).connect(dest);
  o.start(at);
  o.stop(at + dur + 0.05);
}

/** Two knuckle taps on the felt. */
function knock(c: BaseAudioContext, dest: AudioNode, gain: number) {
  const t = c.currentTime + 0.005;
  burst(c, dest, t, 0.06, 420, 4, 1.2 * gain, "lowpass");
  burst(c, dest, t + 0.11, 0.06, 400, 4, gain, "lowpass");
}

/** A soft low drop under an all-in. */
export function thump(c: BaseAudioContext, dest: AudioNode, gain: number) {
  const t = c.currentTime + 0.005;
  tone(c, dest, t, 0.5, 110, gain, "sine", 48);
  burst(c, dest, t, 0.25, 180, 1, gain * 0.7, "lowpass");
}

/** The rank sting: a soft bell run (stingNotes), each note a sine with a faint octave partial. */
export function sting(c: BaseAudioContext, dest: AudioNode, tier: number, gain = 1) {
  const t = c.currentTime + 0.005;
  for (const n of stingNotes(tier)) {
    tone(c, dest, t + n.at, n.dur, n.freq, n.gain * gain, "sine");
    tone(c, dest, t + n.at, n.dur * 0.5, n.freq * 2, n.gain * gain * 0.25, "sine");
  }
}

/** The whole placeholder set: plays any sound when the sample sprite is not available. */
export function fallback(c: BaseAudioContext, dest: AudioNode, name: Sfx, size = 0.3) {
  const t = c.currentTime + 0.005;
  switch (name) {
    case "card":
    case "shuffle":
      burst(c, dest, t, 0.07, rnd(2600, 3400), 0.8, 0.5);
      burst(c, dest, t + 0.01, 0.05, 900, 1.2, 0.25);
      break;
    case "flip":
      burst(c, dest, t, 0.09, rnd(3800, 4600), 1.5, 0.3);
      break;
    case "chip": {
      const n = 2 + Math.round(size * 3);
      for (let i = 0; i < n; i++) {
        const at = t + i * rnd(0.025, 0.05);
        tone(c, dest, at, 0.05, rnd(3200, 4200) - size * 900, 0.12, "triangle");
        burst(c, dest, at, 0.03, rnd(5000, 6500), 3, 0.18);
      }
      break;
    }
    case "chips":
      for (let i = 0; i < 9; i++) {
        const at = t + i * rnd(0.03, 0.07);
        tone(c, dest, at, 0.06, rnd(2800, 4000), 0.1, "triangle");
        burst(c, dest, at, 0.03, rnd(4500, 6500), 3, 0.15);
      }
      break;
    case "check":
      knock(c, dest, 0.6);
      break;
    case "fold":
      burst(c, dest, t, 0.12, 2200, 0.7, 0.25, "highpass");
      break;
    case "allin":
      thump(c, dest, 0.55);
      break;
    case "win":
      [523, 659, 784, 1047].forEach((f, i) => tone(c, dest, t + i * 0.08, 0.45, f, 0.13, "triangle"));
      break;
    case "turn":
      tone(c, dest, t, 0.35, 880, 0.12, "sine");
      tone(c, dest, t + 0.09, 0.4, 1320, 0.08, "sine");
      break;
    case "tick":
      tone(c, dest, t, 0.03, 1800, 0.08, "square");
      break;
    case "click":
      tone(c, dest, t, 0.04, 1200, 0.07, "triangle");
      break;
    case "pop":
      tone(c, dest, t, 0.12, 500, 0.15, "sine", 900);
      break;
    case "sting":
      sting(c, dest, Math.round(size * 9));
      break;
  }
}
