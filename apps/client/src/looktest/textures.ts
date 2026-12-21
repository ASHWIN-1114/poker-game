// Canvas-painted surfaces for the look test: board print, card faces, chip faces, wood grain,
// standee art. Cached per look.
import * as THREE from "three";
import type { Look } from "./directions";

const cache = new Map<string, THREE.CanvasTexture>();
function canvasTex(key: string, w: number, h: number, paint: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  paint(g);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}

export function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function grain(g: CanvasRenderingContext2D, w: number, h: number, amount: number, seed = 1) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
}

function halftone(g: CanvasRenderingContext2D, w: number, h: number, color: string, step: number, maxR: number) {
  g.fillStyle = color;
  for (let y = 0; y < h; y += step)
    for (let x = (y / step) % 2 ? step / 2 : 0; x < w; x += step) {
      const r = maxR * (0.35 + 0.65 * Math.abs(Math.sin(x * 0.004 + y * 0.003)));
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
}

/** Suit shapes, centred at 0,0, about `s` tall. */
export function suitPath(g: CanvasRenderingContext2D, suit: string, s: number) {
  const k = s / 100;
  g.beginPath();
  if (suit === "h") {
    g.moveTo(0, 38 * k);
    g.bezierCurveTo(-60 * k, -5 * k, -38 * k, -55 * k, 0, -25 * k);
    g.bezierCurveTo(38 * k, -55 * k, 60 * k, -5 * k, 0, 38 * k);
  } else if (suit === "d") {
    g.moveTo(0, -48 * k);
    g.quadraticCurveTo(18 * k, -18 * k, 36 * k, 0);
    g.quadraticCurveTo(18 * k, 18 * k, 0, 48 * k);
    g.quadraticCurveTo(-18 * k, 18 * k, -36 * k, 0);
    g.quadraticCurveTo(-18 * k, -18 * k, 0, -48 * k);
  } else if (suit === "s") {
    g.moveTo(0, -46 * k);
    g.bezierCurveTo(-62 * k, 2 * k, -40 * k, 46 * k, -4 * k, 20 * k);
    g.lineTo(-14 * k, 46 * k);
    g.lineTo(14 * k, 46 * k);
    g.lineTo(4 * k, 20 * k);
    g.bezierCurveTo(40 * k, 46 * k, 62 * k, 2 * k, 0, -46 * k);
  } else {
    for (const [x, y] of [
      [0, -22],
      [-24, 8],
      [24, 8],
    ])
      g.moveTo((x + 21) * k, y * k), g.arc(x * k, y * k, 21 * k, 0, Math.PI * 2);
    g.moveTo(-5 * k, 10 * k);
    g.lineTo(-14 * k, 46 * k);
    g.lineTo(14 * k, 46 * k);
    g.lineTo(5 * k, 10 * k);
  }
  g.closePath();
  g.fill();
}

export const CARD_PX = { w: 300, h: 420 };

/** One card face (e.g. "Ah") or "back", in the look's style. */
export function cardTexture(look: Look, card: string) {
  return canvasTex(`card:${look.id}:${card}`, CARD_PX.w, CARD_PX.h, (g) => {
    const { w, h } = CARD_PX;
    const r = 28;
    g.clearRect(0, 0, w, h);
    if (card === "back") {
      roundRect(g, 0, 0, w, h, r);
      g.fillStyle = look.id === "B" ? look.ink : look.red;
      g.fill();
      roundRect(g, 18, 18, w - 36, h - 36, r - 10);
      g.lineWidth = 8;
      g.strokeStyle = look.paper;
      g.stroke();
      g.fillStyle = look.paper;
      g.globalAlpha = 0.9;
      g.font = `700 120px ${look.id === "B" ? "Fredoka Variable" : look.id === "C" ? "Bricolage Grotesque Variable" : "Fraunces Variable"}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(look.id === "B" ? "★" : look.id === "C" ? "✦" : "♣", w / 2, h / 2 + 6);
      g.globalAlpha = 1;
      if (look.id === "C") halftone(g, w, h, "rgba(255,255,255,0.12)", 10, 2.6);
      return;
    }
    const rank = card[0] === "T" ? "10" : card[0];
    const suit = card[1];
    const red = suit === "h" || suit === "d";
    const color = red ? look.red : look.ink;
    roundRect(g, 0, 0, w, h, r);
    g.fillStyle = look.paper;
    g.fill();
    if (look.cardBorder) {
      roundRect(g, look.cardBorder / 2, look.cardBorder / 2, w - look.cardBorder, h - look.cardBorder, r - 4);
      g.lineWidth = look.cardBorder;
      g.strokeStyle = look.ink;
      g.stroke();
    }
    if (look.id === "C") halftone(g, w, h, "rgba(60,40,20,0.06)", 9, 2.2);
    if (look.id === "A") grain(g, w, h, 10, 3);
    // Huge index top-left, big suit under it, giant suit in the centre-right.
    const font = look.id === "B" ? "Fredoka Variable" : look.id === "C" ? "Bricolage Grotesque Variable" : "Fraunces Variable";
    g.fillStyle = color;
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    g.font = `${look.id === "A" ? 700 : 800} ${rank === "10" ? 132 : 150}px ${font}`;
    if (look.id === "C") {
      g.fillStyle = "rgba(76,106,146,0.35)";
      g.fillText(rank, 30, 158);
      g.fillStyle = color;
    }
    g.fillText(rank, 24, 152);
    g.save();
    g.translate(70, 222);
    suitPath(g, suit, 86);
    g.restore();
    g.save();
    g.translate(w - 92, h - 104);
    g.globalAlpha = look.id === "B" ? 1 : 0.92;
    suitPath(g, suit, 150);
    g.restore();
  });
}

/** Board print: a stadium-shaped mat with rings, pot circle and seat spots. */
export function boardTexture(look: Look, half: number, radius: number) {
  const W = 2048;
  const H = Math.round((W * (2 * radius)) / (2 * (half + radius)));
  return canvasTex(`board:${look.id}`, W, H, (g) => {
    const sx = W / (2 * (half + radius));
    const cx = W / 2;
    const cy = H / 2;
    const stad = (r: number) => {
      const L = half * sx;
      const R = r * sx;
      g.beginPath();
      g.moveTo(cx - L, cy - R);
      g.lineTo(cx + L, cy - R);
      g.arc(cx + L, cy, R, -Math.PI / 2, Math.PI / 2);
      g.lineTo(cx - L, cy + R);
      g.arc(cx - L, cy, R, Math.PI / 2, (3 * Math.PI) / 2);
      g.closePath();
    };
    const grad = g.createRadialGradient(cx, cy, 50, cx, cy, W * 0.55);
    grad.addColorStop(0, look.feltLight);
    grad.addColorStop(1, look.felt);
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    if (look.id === "B") {
      // Bold chevrons in the felt.
      g.save();
      stad(radius * 0.98);
      g.clip();
      g.globalAlpha = 0.1;
      g.fillStyle = look.print;
      for (let x = -H; x < W + H; x += 140) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + 70, 0);
        g.lineTo(x + 70 + H / 2, H / 2);
        g.lineTo(x + 70, H);
        g.lineTo(x, H);
        g.lineTo(x + H / 2, H / 2);
        g.closePath();
        g.fill();
      }
      g.restore();
    }
    if (look.id === "C") halftone(g, W, H, "rgba(42,38,34,0.07)", 14, 3.6);
    // Betting ring.
    g.strokeStyle = look.print;
    g.globalAlpha = 0.85;
    g.lineWidth = look.id === "B" ? 14 : 8;
    stad(radius * 0.62);
    g.stroke();
    if (look.id !== "B") {
      g.lineWidth = 3;
      g.setLineDash(look.id === "C" ? [18, 14] : []);
      stad(radius * 0.56);
      g.stroke();
      g.setLineDash([]);
    }
    // Pot circle.
    g.globalAlpha = 0.9;
    g.lineWidth = look.id === "B" ? 12 : 6;
    g.beginPath();
    g.arc(cx, cy - 0.3 * sx, 0.16 * sx, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 0.55;
    g.fillStyle = look.print;
    g.font = `800 ${look.id === "B" ? 40 : 34}px ${look.id === "B" ? "Fredoka Variable" : look.id === "C" ? "Bricolage Grotesque Variable" : "Fraunces Variable"}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("POT", cx, cy - 0.3 * sx);
    // Board-card slots.
    g.globalAlpha = 0.28;
    g.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
      const x = cx + (i - 2) * 0.27 * sx;
      roundRect(g, x - 0.12 * sx, cy + 0.06 * sx - 0.168 * sx, 0.24 * sx, 0.336 * sx, 14);
      g.stroke();
    }
    g.globalAlpha = 1;
    if (look.id === "A") grain(g, W, H, 9, 7);
    // Outer print border.
    g.lineWidth = look.id === "B" ? 18 : 10;
    g.strokeStyle = look.id === "B" ? look.ink : look.print;
    g.globalAlpha = look.id === "B" ? 0.9 : 0.6;
    stad(radius * 0.985);
    g.stroke();
    g.globalAlpha = 1;
  });
}

/** Chip face: value ring and edge marks. */
export function chipTexture(look: Look, color: string, value: string) {
  return canvasTex(`chip:${look.id}:${color}:${value}`, 256, 256, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 256, 256);
    const light = look.id === "B" ? "#FFFFFF" : look.paper;
    // Edge marks.
    g.fillStyle = light;
    for (let i = 0; i < 8; i++) {
      g.save();
      g.translate(128, 128);
      g.rotate((i / 8) * Math.PI * 2);
      g.fillRect(-14, -128, 28, look.id === "C" ? 22 : 34);
      g.restore();
    }
    g.beginPath();
    g.arc(128, 128, 78, 0, Math.PI * 2);
    g.lineWidth = look.id === "B" ? 12 : 6;
    g.strokeStyle = light;
    g.stroke();
    g.fillStyle = light;
    g.font = `800 64px ${look.id === "B" ? "Fredoka Variable" : look.id === "C" ? "Bricolage Grotesque Variable" : "Fraunces Variable"}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(value, 128, 134);
    if (look.id === "A") grain(g, 256, 256, 22, 5);
    if (look.id === "C") halftone(g, 256, 256, "rgba(0,0,0,0.08)", 8, 2);
  });
}

export function chipEdgeTexture(look: Look, color: string) {
  return canvasTex(`edge:${look.id}:${color}`, 256, 16, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 256, 16);
    g.fillStyle = look.id === "B" ? "#FFFFFF" : look.paper;
    for (let i = 0; i < 8; i++) g.fillRect(i * 32 + 8, 0, 16, 16);
  });
}

/** Wood grain (colour map). */
export function woodTexture(base: string, key: string, rings = 40) {
  return canvasTex(`wood:${key}`, 512, 512, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < rings; i++) {
      g.strokeStyle = `rgba(30,15,5,${0.05 + (i % 3) * 0.03})`;
      g.lineWidth = 2 + (i % 4);
      g.beginPath();
      const y = (i / rings) * 512;
      g.moveTo(0, y);
      for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 6);
      g.stroke();
    }
    grain(g, 512, 512, 14, 11);
  });
}

/** Vertical sky gradient for the background. */
export function skyTexture(look: Look) {
  return canvasTex(`sky:${look.id}`, 16, 512, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, look.sky[0]);
    grad.addColorStop(1, look.sky[1]);
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 512);
  });
}

export interface StandeeArt {
  body: string;
  skin: string;
  hair: string;
  hat: "none" | "beret" | "bowler" | "cap";
  glasses: boolean;
}

/** Illustrated standee art (front face). Drawn in a 400×600 box; silhouette matches standeeShape(). */
export function standeeTexture(look: Look, a: StandeeArt, key: string) {
  return canvasTex(`standee:${key}`, 400, 600, (g) => {
    const ink = look.ink;
    g.fillStyle = look.paper;
    g.fillRect(0, 0, 400, 600);
    g.lineJoin = "round";
    g.lineCap = "round";
    g.lineWidth = 10;
    g.strokeStyle = ink;
    // Body (shoulders to bottom).
    g.fillStyle = a.body;
    g.beginPath();
    g.moveTo(70, 600);
    g.bezierCurveTo(60, 430, 110, 360, 200, 355);
    g.bezierCurveTo(290, 360, 340, 430, 330, 600);
    g.closePath();
    g.fill();
    g.stroke();
    // Collar / scarf stripe.
    g.fillStyle = look.paper;
    g.beginPath();
    g.moveTo(150, 372);
    g.quadraticCurveTo(200, 420, 250, 372);
    g.quadraticCurveTo(200, 395, 150, 372);
    g.fill();
    g.stroke();
    // Arms resting forward.
    g.fillStyle = a.body;
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.ellipse(200 + sx * 110, 520, 42, 70, sx * 0.2, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = a.skin;
      g.beginPath();
      g.arc(200 + sx * 100, 575, 26, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = a.body;
    }
    // Head.
    g.fillStyle = a.skin;
    g.beginPath();
    g.arc(200, 215, 130, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // Hair.
    g.fillStyle = a.hair;
    g.beginPath();
    g.arc(200, 205, 132, Math.PI * 1.05, Math.PI * 1.95);
    g.quadraticCurveTo(250, 150, 200, 140);
    g.quadraticCurveTo(140, 150, 75, 180);
    g.closePath();
    g.fill();
    g.stroke();
    // Face.
    g.fillStyle = ink;
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.ellipse(200 + sx * 45, 225, 11, 15, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "rgba(220,90,80,0.35)";
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.arc(200 + sx * 75, 265, 20, 0, Math.PI * 2);
      g.fill();
    }
    g.beginPath();
    g.arc(200, 262, 38, 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();
    if (a.glasses) {
      g.lineWidth = 7;
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.arc(200 + sx * 45, 225, 30, 0, Math.PI * 2);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(185, 222);
      g.lineTo(215, 222);
      g.stroke();
      g.lineWidth = 10;
    }
    // Hats.
    g.fillStyle = look.players[(key.length * 3) % look.players.length];
    if (a.hat === "beret") {
      g.beginPath();
      g.ellipse(185, 95, 120, 48, -0.15, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    } else if (a.hat === "bowler") {
      g.fillStyle = ink;
      g.beginPath();
      g.ellipse(200, 110, 150, 26, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(200, 105, 95, Math.PI, 0);
      g.fill();
    } else if (a.hat === "cap") {
      g.beginPath();
      g.arc(200, 120, 118, Math.PI, 0);
      g.closePath();
      g.fill();
      g.stroke();
      g.beginPath();
      g.ellipse(290, 122, 80, 18, 0.1, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    halftone(g, 400, 600, "rgba(42,38,34,0.06)", 10, 2.4);
  });
}
