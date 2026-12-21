// Synthesized placeholder sounds (Web Audio, no files). Real sound design comes in M2.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = false;

export function startAudio() {
  if (ctx) {
    void ctx.resume();
    return;
  }
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

export function setMuted(m: boolean) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.5;
}

const jit = (v: number, a = 0.07) => v * (1 + (Math.random() * 2 - 1) * a);

function noise(dur: number, type: BiquadFilterType, freq: number, q: number, gain: number, when = 0) {
  if (!ctx || !master || !noiseBuf) return;
  const t = ctx.currentTime + when;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

function tone(freq: number, dur: number, type: OscillatorType, gain: number, when = 0, slideTo?: number) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

const clack = (n = 1) => {
  for (let i = 0; i < n; i++) {
    noise(0.045, "bandpass", jit(3300), 4, 0.4, i * 0.05);
    tone(jit(2500), 0.03, "square", 0.03, i * 0.05);
  }
};

export const sfx = {
  slap: (pitch = 1) => {
    noise(0.08, "bandpass", jit(1700 * pitch), 1.1, 0.5);
    tone(jit(170 * pitch), 0.06, "sine", 0.25);
  },
  riffle: () => {
    for (let i = 0; i < 16; i++) noise(0.02, "highpass", jit(4200), 0.8, 0.16, i * 0.022);
  },
  flip: () => noise(0.1, "bandpass", jit(2600), 0.8, 0.35),
  tick: (pitch = 1) => {
    tone(jit(880 * pitch, 0.02), 0.08, "triangle", 0.22);
    noise(0.03, "highpass", 5000, 1, 0.2);
  },
  clack,
  slam: () => {
    tone(95, 0.3, "sine", 0.8, 0, 42);
    noise(0.14, "lowpass", 900, 0.8, 0.6);
    clack(4);
  },
  flick: () => noise(0.12, "bandpass", jit(1100), 0.6, 0.25),
  drumroll: (dur: number) => {
    const n = Math.floor(dur / 0.035);
    for (let i = 0; i < n; i++) noise(0.05, "bandpass", 1900, 0.6, 0.08 + (i / n) * 0.3, i * 0.035);
  },
  hit: () => {
    tone(110, 0.6, "sine", 0.7, 0, 52);
    noise(0.35, "lowpass", 2400, 0.5, 0.35);
    [523, 659, 784].forEach((f, i) => tone(f, 0.55, "triangle", 0.16, i * 0.01));
  },
  sting: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, "triangle", 0.2, i * 0.09)),
  chaChing: () => {
    tone(1318, 0.45, "sine", 0.25);
    tone(1760, 0.7, "sine", 0.25, 0.09);
    for (let i = 0; i < 6; i++) noise(0.05, "highpass", jit(6000), 2, 0.12, 0.12 + i * 0.06);
  },
  sad: () => tone(330, 0.5, "sawtooth", 0.06, 0, 220),
};
