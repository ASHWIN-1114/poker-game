// A small 2D particle layer over the table for the loud moments: fireballs, smoke, sparks, sparkles, juice.
// One canvas, made on first use and hidden whenever nothing is alive, so it costs nothing at rest. The
// particles are a fixed pool and the soft sprites are drawn once: no allocations while it runs.
import { useUi } from "../../state/ui";
import { PALETTE, rgba } from "../theme";

const MAX = 700;
type Kind = "glow" | "smoke" | "spark" | "chunk" | "star" | "drop" | "flake" | "ring";

interface P {
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  /** Seconds lived; negative while it waits to appear. */
  age: number;
  ttl: number;
  size: number;
  /** Size at the end, as a share of `size`. */
  grow: number;
  rot: number;
  spin: number;
  color: string;
  alpha: number;
}

const pool: P[] = Array.from({ length: MAX }, () => ({ kind: "glow", x: 0, y: 0, vx: 0, vy: 0, gravity: 0, drag: 0, age: 0, ttl: 0, size: 0, grow: 1, rot: 0, spin: 0, color: "", alpha: 1 }));
let alive = 0; // pool[0..alive) are live
let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let dpr = 1;
let last = 0;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];

/** Halfway (or `k`) between two palette colours. */
function mix(a: string, b: string, k = 0.5) {
  const at = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return "#" + [0, 1, 2].map((i) => Math.round(at(a, i) * (1 - k) + at(b, i) * k).toString(16).padStart(2, "0")).join("");
}
const FLAME = mix(PALETTE.coral, PALETTE.gold);
export const RAINBOW = [PALETTE.coral, FLAME, PALETTE.gold, PALETTE.mint, PALETTE.chipBlue, PALETTE.chipPurple];

const sprites = new Map<string, HTMLCanvasElement>();
/** A soft round sprite (or a four-point star) in one colour, drawn once. */
function sprite(kind: "glow" | "smoke" | "star", color: string) {
  const key = kind + color;
  let c = sprites.get(key);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (kind === "smoke") {
    r.addColorStop(0, rgba(color, 0.75));
    r.addColorStop(0.55, rgba(color, 0.4));
  } else {
    r.addColorStop(0, rgba(kind === "star" ? color : PALETTE.white, 1));
    r.addColorStop(kind === "star" ? 0.12 : 0.1, rgba(color, 0.8));
    r.addColorStop(kind === "star" ? 0.3 : 0.55, rgba(color, 0.26));
  }
  r.addColorStop(1, rgba(color, 0));
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  if (kind === "star") {
    // The points in the star's own colour, with a small white heart.
    for (const [fill, long, waist] of [[color, 31, 6], [PALETTE.white, 15, 2.5]] as const) {
      g.fillStyle = fill;
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const l = i % 2 ? waist : long;
        g.lineTo(32 + Math.cos((i * Math.PI) / 4) * l, 32 + Math.sin((i * Math.PI) / 4) * l);
      }
      g.fill();
    }
  }
  sprites.set(key, c);
  return c;
}

function add(p: Partial<P> & Pick<P, "kind" | "x" | "y" | "ttl" | "size" | "color">) {
  if (alive >= MAX) return;
  Object.assign(pool[alive++], { vx: 0, vy: 0, gravity: 0, drag: 0, age: 0, grow: 1, rot: 0, spin: 0, alpha: 1 }, p);
  if (alive === 1) start();
}

function start() {
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.className = "particles";
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d");
  }
  dpr = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  canvas.style.display = "block";
  last = performance.now();
  requestAnimationFrame(frame);
}

function draw(g: CanvasRenderingContext2D, p: P) {
  const k = p.age / p.ttl;
  const size = p.size * (1 + (p.grow - 1) * (1 - (1 - k) * (1 - k)));
  switch (p.kind) {
    case "glow":
    case "smoke":
    case "star": {
      const twinkle = p.kind === "star" ? 0.6 + 0.4 * Math.sin(p.age * 22 + p.rot * 9) : 1;
      g.globalAlpha = p.alpha * twinkle * (p.kind === "smoke" ? Math.min(1, k * 8) * (1 - k) : 1 - k * k);
      g.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr);
      if (p.kind !== "glow") g.rotate(p.rot);
      g.drawImage(sprite(p.kind, p.color), -size / 2, -size / 2, size, size);
      break;
    }
    case "spark":
      g.globalAlpha = p.alpha * (1 - k);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.strokeStyle = p.color;
      g.lineWidth = size;
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045);
      g.stroke();
      break;
    case "ring":
      g.globalAlpha = p.alpha * (1 - k) * (1 - k);
      g.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr);
      g.strokeStyle = p.color;
      g.lineWidth = 1 + 9 * (1 - k);
      g.beginPath();
      g.arc(0, 0, size, 0, Math.PI * 2);
      g.stroke();
      break;
    default: {
      // chunk (debris), flake (confetti: flutters by squashing), drop (juice)
      g.globalAlpha = p.alpha * Math.min(1, (1 - k) * 3);
      g.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr);
      g.fillStyle = p.color;
      if (p.kind === "drop") {
        g.rotate(Math.atan2(p.vy, p.vx));
        g.beginPath();
        g.ellipse(0, 0, size * (0.6 + Math.min(1, Math.hypot(p.vx, p.vy) / 500)), size * 0.5, 0, 0, Math.PI * 2);
        g.fill();
      } else {
        g.rotate(p.rot);
        if (p.kind === "flake") g.scale(1, Math.cos(p.age * 9 + p.spin));
        g.fillRect(-size / 2, -size / 3, size, size / 1.5);
      }
    }
  }
}

const UNDER: Kind[] = ["smoke", "drop", "chunk", "flake"];

function frame(now: number) {
  const g = ctx!;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (let i = 0; i < alive; i++) {
    const p = pool[i];
    p.age += dt;
    if (p.age >= p.ttl) {
      // Swap the dead one out with the last live one; both stay in the pool.
      pool[i--] = pool[--alive];
      pool[alive] = p;
      continue;
    }
    if (p.age < 0) continue;
    const drag = Math.exp(-p.drag * dt);
    p.vx *= drag;
    p.vy = p.vy * drag + p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.spin * dt;
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = 1;
  g.clearRect(0, 0, canvas!.width, canvas!.height);
  g.lineCap = "round";
  for (let i = 0; i < alive; i++) if (pool[i].age >= 0 && UNDER.includes(pool[i].kind)) draw(g, pool[i]);
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < alive; i++) if (pool[i].age >= 0 && !UNDER.includes(pool[i].kind)) draw(g, pool[i]);
  if (alive > 0) requestAnimationFrame(frame);
  else canvas!.style.display = "none";
}

/** How many of `n` to make: a third under reduced motion. */
const count = (n: number) => Math.ceil(n * (useUi.getState().reduceMotion ? 0.33 : 1));

/** Calls `make` for `n` particles thrown out in every direction at speed lo..hi. */
function spray(n: number, lo: number, hi: number, make: (vx: number, vy: number) => void) {
  for (let i = count(n); i > 0; i--) {
    const a = Math.random() * Math.PI * 2;
    const s = rnd(lo, hi);
    make(Math.cos(a) * s, Math.sin(a) * s);
  }
}

/** A fireball: white-hot core, rolling flame, black smoke that climbs, sparks and falling debris. */
export function blast(x: number, y: number, size = 1) {
  add({ kind: "glow", x, y, ttl: 0.32, size: 420 * size, grow: 1.3, color: PALETTE.heroLight });
  add({ kind: "ring", x, y, ttl: 0.55, size: 20 * size, grow: 11, color: PALETTE.keyLight, alpha: 0.8 });
  spray(34, 20, 330 * size, (vx, vy) =>
    add({ kind: "glow", x, y, vx, vy: vy - 60, drag: 3.4, gravity: -60, ttl: rnd(0.45, 1.05), size: rnd(50, 120) * size, grow: 0.35, color: pick([FLAME, PALETTE.coral, PALETTE.gold, PALETTE.coralLo]), age: -rnd(0, 0.08) }),
  );
  spray(26, 10, 170 * size, (vx, vy) =>
    add({ kind: "smoke", x, y, vx, vy: vy - 40, drag: 1.8, gravity: -70, ttl: rnd(1.3, 2.6), size: rnd(50, 100) * size, grow: 2.3, rot: rnd(0, 6), spin: rnd(-0.6, 0.6), color: pick([PALETTE.ink2, PALETTE.ink3, PALETTE.railHi]), age: -rnd(0.05, 0.35), alpha: 0.9 }),
  );
  spray(44, 200, 800 * size, (vx, vy) =>
    add({ kind: "spark", x, y, vx, vy: vy - 140, drag: 1.6, gravity: 620, ttl: rnd(0.5, 1.2), size: rnd(1.5, 3.2), color: pick([PALETTE.goldHi, PALETTE.heroLight, FLAME]) }),
  );
  spray(22, 120, 460 * size, (vx, vy) =>
    add({ kind: "chunk", x, y, vx, vy: vy - 240, drag: 0.5, gravity: 900, ttl: rnd(0.9, 1.6), size: rnd(5, 13) * size, rot: rnd(0, 6), spin: rnd(-14, 14), color: pick([PALETTE.ink3, PALETTE.railHi, PALETTE.brassLo, PALETTE.ivoryEdge]) }),
  );
}

/** Fairy dust: twinkling stars in the given colours, thrown wide, then drifting down. */
export function sparkles(x: number, y: number, colors: readonly string[], n = 90, reach = 1) {
  spray(n, 60 * reach, 620 * reach, (vx, vy) =>
    add({ kind: "star", x, y, vx, vy: vy - 60, drag: 2.6, gravity: 130, ttl: rnd(0.8, 1.9), size: rnd(12, 38), grow: 0.4, rot: rnd(0, 1.5), spin: rnd(-2, 2), color: pick(colors) }),
  );
  if (n < 40) return;
  colors.forEach((color, i) => add({ kind: "ring", x, y, ttl: 0.75, size: 14, grow: 13 + i * 1.6, color, age: -i * 0.03, alpha: 0.7 }));
  add({ kind: "glow", x, y, ttl: 0.3, size: 300 * reach, grow: 1.4, color: PALETTE.white, alpha: 0.9 });
}

/** Wet stuff: drops flung out and falling. */
export function splash(x: number, y: number, colors: readonly string[], n = 34) {
  spray(n, 60, 430, (vx, vy) => add({ kind: "drop", x, y, vx, vy: vy * 0.8 - 130, drag: 0.9, gravity: 900, ttl: rnd(0.4, 0.95), size: rnd(3, 10), grow: 0.5, color: pick(colors) }));
}

/** Paper confetti: up in a fan, fluttering down. */
export function confetti(x: number, y: number, n = 80) {
  for (let i = count(n); i > 0; i--)
    add({ kind: "flake", x, y, vx: rnd(-360, 360), vy: rnd(-620, -120), drag: 2, gravity: 420, ttl: rnd(1.3, 2.6), size: rnd(6, 12), rot: rnd(0, 6), spin: rnd(-6, 6), color: pick([...RAINBOW, PALETTE.ivory]) });
}

/** Ice off the dab: pale shards and frost. */
export function frost(x: number, y: number) {
  spray(26, 120, 480, (vx, vy) => add({ kind: "chunk", x, y, vx, vy: vy - 80, drag: 2, gravity: 420, ttl: rnd(0.5, 1.1), size: rnd(4, 11), rot: rnd(0, 6), spin: rnd(-9, 9), color: pick([PALETTE.white, PALETTE.rimLight, PALETTE.ivory]), alpha: 0.9 }));
  spray(26, 40, 380, (vx, vy) => add({ kind: "star", x, y, vx, vy, drag: 2.6, gravity: 60, ttl: rnd(0.6, 1.4), size: rnd(10, 28), grow: 0.3, rot: rnd(0, 1), color: pick([PALETTE.rimLight, PALETTE.chipBlue]) }));
  add({ kind: "ring", x, y, ttl: 0.5, size: 24, grow: 6, color: PALETTE.rimLight, alpha: 0.8 });
}

/** Embers rising off a flame. */
export function embers(x: number, y: number) {
  for (let i = count(22); i > 0; i--)
    add({ kind: "glow", x: x + rnd(-18, 18), y: y + rnd(0, 16), vx: rnd(-24, 24), vy: rnd(-170, -50), drag: 0.7, ttl: rnd(0.6, 1.5), size: rnd(6, 26), grow: 0.2, color: pick([FLAME, PALETTE.gold, PALETTE.coral]), age: -rnd(0, 1.2) });
}

/** One puff of a plane's smoke trail. */
export function puff(x: number, y: number, hot: boolean) {
  add({ kind: "smoke", x, y, vx: rnd(-8, 8), vy: rnd(-14, 4), ttl: rnd(0.7, 1.1), size: rnd(12, 18), grow: 2.8, rot: rnd(0, 6), color: hot ? PALETTE.ink3 : PALETTE.ivoryEdge, alpha: hot ? 0.8 : 0.45 });
  if (hot) add({ kind: "glow", x, y, ttl: 0.3, size: 26, grow: 0.2, color: FLAME });
}
