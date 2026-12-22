// All 52 faces and the back, painted once into one canvas texture (one texture, one draw call
// for every card on the table). Look v5 (art-direction §5): ivory stock, oversized rounded indices,
// big glossy pips, crest marks on court cards, a 4-colour option; deep navy back with brass geometry.
import * as THREE from "three";
import { FONT, PALETTE, rgba, SUIT_COLORS } from "../theme";

export const ATLAS_COLS = 8;
export const ATLAS_ROWS = 7;
export const BACK_CELL = 52;
const CW = 240;
const CH = 336;

const RANKS = "23456789TJQKA";
const SUITS = "shdc";

export const cardCell = (c: string) => SUITS.indexOf(c[1]) * 13 + RANKS.indexOf(c[0]);

/** Ink for a suit: hearts/diamonds red and spades/clubs black, or diamonds blue and clubs green (4-colour). */
export function suitColor(suit: string, fourColor: boolean): string {
  if (suit === "h") return SUIT_COLORS.red;
  if (suit === "d") return fourColor ? SUIT_COLORS.blue : SUIT_COLORS.red;
  if (suit === "c") return fourColor ? SUIT_COLORS.green : SUIT_COLORS.black;
  return SUIT_COLORS.black;
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Suit outline as a path (drawn, not a font glyph, so it looks the same everywhere). Centred at 0,0, size ≈ s. */
function suitShape(g: CanvasRenderingContext2D, suit: string, s: number) {
  g.beginPath();
  const k = s / 100;
  if (suit === "h") {
    g.moveTo(0, 40 * k);
    g.bezierCurveTo(-64 * k, -4 * k, -50 * k, -54 * k, -24 * k, -50 * k);
    g.bezierCurveTo(-9 * k, -48 * k, 0, -36 * k, 0, -26 * k);
    g.bezierCurveTo(0, -36 * k, 9 * k, -48 * k, 24 * k, -50 * k);
    g.bezierCurveTo(50 * k, -54 * k, 64 * k, -4 * k, 0, 40 * k);
  } else if (suit === "d") {
    g.moveTo(0, -52 * k);
    g.quadraticCurveTo(16 * k, -22 * k, 40 * k, 0);
    g.quadraticCurveTo(16 * k, 22 * k, 0, 52 * k);
    g.quadraticCurveTo(-16 * k, 22 * k, -40 * k, 0);
    g.quadraticCurveTo(-16 * k, -22 * k, 0, -52 * k);
  } else if (suit === "s") {
    g.moveTo(0, -52 * k);
    g.bezierCurveTo(-30 * k, -20 * k, -62 * k, -2 * k, -44 * k, 22 * k);
    g.bezierCurveTo(-31 * k, 38 * k, -12 * k, 32 * k, -6 * k, 20 * k);
    g.quadraticCurveTo(-8 * k, 40 * k, -22 * k, 50 * k);
    g.lineTo(22 * k, 50 * k);
    g.quadraticCurveTo(8 * k, 40 * k, 6 * k, 20 * k);
    g.bezierCurveTo(12 * k, 32 * k, 31 * k, 38 * k, 44 * k, 22 * k);
    g.bezierCurveTo(62 * k, -2 * k, 30 * k, -20 * k, 0, -52 * k);
  } else {
    const ball = (x: number, y: number) => {
      g.moveTo(x + 22 * k, y);
      g.arc(x, y, 22 * k, 0, Math.PI * 2);
    };
    ball(0, -27 * k);
    ball(-25 * k, 10 * k);
    ball(25 * k, 10 * k);
    g.moveTo(-6 * k, 2 * k);
    g.quadraticCurveTo(-6 * k, 38 * k, -22 * k, 50 * k);
    g.lineTo(22 * k, 50 * k);
    g.quadraticCurveTo(6 * k, 38 * k, 6 * k, 2 * k);
    g.closePath();
  }
}

/** A filled pip with a soft top gloss, so it reads as printed ink with a little shine. */
function pip(g: CanvasRenderingContext2D, suit: string, s: number, color: string) {
  suitShape(g, suit, s);
  g.fillStyle = color;
  g.fill();
  g.save();
  g.clip();
  const gl = g.createLinearGradient(0, -s / 2, 0, s * 0.1);
  gl.addColorStop(0, rgba(PALETTE.white, 0.28));
  gl.addColorStop(1, rgba(PALETTE.white, 0));
  g.fillStyle = gl;
  g.fillRect(-s, -s, s * 2, s * 1.1);
  g.restore();
}

/** Ivory stock: rounded card, faint warm falloff to the bottom, crisp edge, thin printed brass border. */
function stock(g: CanvasRenderingContext2D, x: number, y: number) {
  const pad = 6;
  roundRect(g, x + pad, y + pad, CW - pad * 2, CH - pad * 2, 22);
  g.fillStyle = PALETTE.ivory;
  g.fill();
  const fall = g.createLinearGradient(0, y, 0, y + CH);
  fall.addColorStop(0, rgba(PALETTE.ivoryEdge, 0));
  fall.addColorStop(1, rgba(PALETTE.ivoryEdge, 0.45));
  g.fillStyle = fall;
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = PALETTE.ivoryEdge;
  g.stroke();
}

/** Court-card crest marks, centred at 0,0, about 76 wide: K crown, Q tiara, J shield with a chevron. */
function crest(g: CanvasRenderingContext2D, rank: string, color: string) {
  g.fillStyle = color;
  g.strokeStyle = PALETTE.brass;
  g.lineWidth = 2.5;
  g.lineJoin = "round";
  const pearl = (px: number, py: number, r: number) => {
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  };
  if (rank === "J") {
    g.beginPath();
    g.moveTo(-32, -34);
    g.lineTo(32, -34);
    g.lineTo(32, 0);
    g.quadraticCurveTo(32, 26, 0, 40);
    g.quadraticCurveTo(-32, 26, -32, 0);
    g.closePath();
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(-19, -10);
    g.lineTo(0, 8);
    g.lineTo(19, -10);
    g.lineWidth = 8;
    g.lineCap = "round";
    g.strokeStyle = PALETTE.ivory;
    g.stroke();
    return;
  }
  g.beginPath();
  if (rank === "K") {
    g.moveTo(-34, 18);
    g.lineTo(-40, -22);
    g.lineTo(-18, 0);
    g.lineTo(0, -32);
    g.lineTo(18, 0);
    g.lineTo(40, -22);
    g.lineTo(34, 18);
  } else {
    g.moveTo(-36, 18);
    g.lineTo(-38, -6);
    g.quadraticCurveTo(-26, 6, -17, -14);
    g.quadraticCurveTo(-8, 4, 0, -24);
    g.quadraticCurveTo(8, 4, 17, -14);
    g.quadraticCurveTo(26, 6, 38, -6);
    g.lineTo(36, 18);
  }
  g.closePath();
  g.fill();
  g.stroke();
  roundRect(g, -38, 20, 76, 14, 5);
  g.fill();
  g.stroke();
  if (rank === "K") [[-40, -24], [0, -35], [40, -24]].forEach(([px, py]) => pearl(px, py, 6));
  else [[-38, -9], [-17, -17], [0, -28], [17, -17], [38, -9]].forEach(([px, py]) => pearl(px, py, 5));
}

/**
 * Face: a jumbo rank and suit top-left (seen from a seat the card squashes to ~70% height, so nothing
 * small carries meaning), and one big glossy pip bottom-right; aces get a brass halo, court cards a
 * brass-framed crest panel.
 */
function drawFace(g: CanvasRenderingContext2D, x: number, y: number, card: string, fourColor: boolean) {
  const rank = card[0] === "T" ? "10" : card[0];
  const suit = card[1];
  const color = suitColor(suit, fourColor);
  stock(g, x, y);
  roundRect(g, x + 15, y + 15, CW - 30, CH - 30, 14);
  g.lineWidth = 2;
  g.strokeStyle = rgba(PALETTE.brass, 0.3);
  g.stroke();

  g.save();
  g.translate(x, y);
  // Index: heavy rounded display face, condensed for "10" so it stays in the corner.
  g.fillStyle = color;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = `700 ${rank === "10" ? 112 : 136}px ${FONT.display}`;
  if (rank === "10") {
    g.save();
    g.translate(68, 126);
    g.scale(0.74, 1);
    g.fillText(rank, 0, 0);
    g.restore();
  } else g.fillText(rank, 66, 128);
  g.save();
  g.translate(66, 182);
  pip(g, suit, 74, color);
  g.restore();

  if ("JQK".includes(card[0])) {
    g.translate(162, 240);
    roundRect(g, -58, -76, 116, 152, 14);
    const tint = g.createLinearGradient(0, -76, 0, 76);
    tint.addColorStop(0, rgba(PALETTE.brass, 0.1));
    tint.addColorStop(1, rgba(PALETTE.brass, 0.24));
    g.fillStyle = tint;
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = PALETTE.brass;
    g.stroke();
    roundRect(g, -50, -68, 100, 136, 9);
    g.lineWidth = 1.5;
    g.strokeStyle = rgba(PALETTE.brassLo, 0.7);
    g.stroke();
    g.save();
    g.translate(0, -16);
    crest(g, card[0], color);
    g.restore();
    g.translate(0, 46);
    pip(g, suit, 34, color);
  } else if (card[0] === "A") {
    // Halo and ring stay inside the printed border (they must not bleed into the next atlas cell).
    roundRect(g, 15, 15, CW - 30, CH - 30, 14);
    g.clip();
    g.translate(150, 236);
    const halo = g.createRadialGradient(0, 0, 20, 0, 0, 90);
    halo.addColorStop(0, rgba(PALETTE.brass, 0.3));
    halo.addColorStop(1, rgba(PALETTE.brass, 0));
    g.fillStyle = halo;
    g.fillRect(-90, -90, 180, 180);
    g.beginPath();
    g.arc(0, 0, 72, 0, Math.PI * 2);
    g.lineWidth = 2;
    g.strokeStyle = rgba(PALETTE.brass, 0.6);
    g.stroke();
    pip(g, suit, 128, color);
  } else {
    g.translate(156, 242);
    pip(g, suit, 128, color);
  }
  g.restore();
}

function star(g: CanvasRenderingContext2D, points: number, outer: number, inner: number) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 ? inner : outer;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
}

/** Back: thin ivory border, deep navy field lit from the centre, brass diamond lattice, double frame, star medallion. */
function drawBack(g: CanvasRenderingContext2D, x: number, y: number) {
  stock(g, x, y);
  const cx = x + CW / 2;
  const cy = y + CH / 2;
  roundRect(g, x + 14, y + 14, CW - 28, CH - 28, 16);
  const field = g.createRadialGradient(cx, cy, 10, cx, cy, CH * 0.6);
  field.addColorStop(0, PALETTE.navy);
  field.addColorStop(1, PALETTE.navyLo);
  g.fillStyle = field;
  g.fill();
  g.save();
  g.clip();
  // Diamond lattice, with a small brass diamond in every cell.
  const step = 26;
  g.strokeStyle = rgba(PALETTE.brass, 0.32);
  g.lineWidth = 1.5;
  for (let i = -CH; i < CW + CH; i += step) {
    g.beginPath();
    g.moveTo(x + i, y);
    g.lineTo(x + i + CH, y + CH);
    g.moveTo(x + i, y + CH);
    g.lineTo(x + i + CH, y);
    g.stroke();
  }
  g.fillStyle = rgba(PALETTE.brass, 0.5);
  for (let a = -CH; a < CW + CH; a += step)
    for (let b = -CH; b < CW + CH; b += step) {
      const u = x - y + a + step / 2; // X − Y on a "\" line, shifted half a cell
      const v = x + y + CH + b + step / 2; // X + Y on a "/" line, shifted half a cell
      const px = (u + v) / 2;
      const py = (v - u) / 2;
      if (px < x || px > x + CW || py < y || py > y + CH) continue;
      g.beginPath();
      g.moveTo(px, py - 3.5);
      g.lineTo(px + 3.5, py);
      g.lineTo(px, py + 3.5);
      g.lineTo(px - 3.5, py);
      g.fill();
    }
  g.restore();
  // Double brass frame with corner diamonds.
  roundRect(g, x + 26, y + 26, CW - 52, CH - 52, 10);
  g.lineWidth = 3;
  g.strokeStyle = PALETTE.brass;
  g.stroke();
  roundRect(g, x + 33, y + 33, CW - 66, CH - 66, 7);
  g.lineWidth = 1.2;
  g.strokeStyle = rgba(PALETTE.brass, 0.6);
  g.stroke();
  g.fillStyle = PALETTE.brassHi;
  for (const [px, py] of [[x + 26, y + 26], [x + CW - 26, y + 26], [x + 26, y + CH - 26], [x + CW - 26, y + CH - 26]]) {
    g.beginPath();
    g.moveTo(px, py - 8);
    g.lineTo(px + 8, py);
    g.lineTo(px, py + 8);
    g.lineTo(px - 8, py);
    g.fill();
  }
  // Medallion: navy oval, double brass ring, eight-point brass star.
  g.save();
  g.translate(cx, cy);
  g.beginPath();
  g.ellipse(0, 0, 58, 68, 0, 0, Math.PI * 2);
  g.fillStyle = PALETTE.navyLo;
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = PALETTE.brass;
  g.stroke();
  g.beginPath();
  g.ellipse(0, 0, 49, 59, 0, 0, Math.PI * 2);
  g.lineWidth = 1.2;
  g.strokeStyle = rgba(PALETTE.brass, 0.7);
  g.stroke();
  star(g, 8, 40, 17);
  const metal = g.createLinearGradient(0, -40, 0, 40);
  metal.addColorStop(0, PALETTE.brassHi);
  metal.addColorStop(1, PALETTE.brassLo);
  g.fillStyle = metal;
  g.fill();
  g.beginPath();
  g.arc(0, 0, 9, 0, Math.PI * 2);
  g.fillStyle = PALETTE.navyLo;
  g.fill();
  g.beginPath();
  g.arc(0, 0, 4, 0, Math.PI * 2);
  g.fillStyle = PALETTE.brassHi;
  g.fill();
  g.restore();
}

const atlases = new Map<boolean, Promise<THREE.CanvasTexture>>();

/** The card atlas for the 2-colour or 4-colour deck; each is painted once, the first time it is asked for. */
export function cardAtlas(fourColor = false): Promise<THREE.CanvasTexture> {
  let p = atlases.get(fourColor);
  if (!p) {
    p = paint(fourColor);
    atlases.set(fourColor, p);
  }
  return p;
}

async function paint(fourColor: boolean): Promise<THREE.CanvasTexture> {
  try {
    await document.fonts.load(`700 92px "${FONT.displayFamily}"`);
  } catch {
    /* fall back to Inter / system-ui */
  }
  const canvas = document.createElement("canvas");
  canvas.width = CW * ATLAS_COLS;
  canvas.height = CH * ATLAS_ROWS;
  const g = canvas.getContext("2d")!;
  for (let s = 0; s < 4; s++)
    for (let r = 0; r < 13; r++) {
      const cell = s * 13 + r;
      drawFace(g, (cell % ATLAS_COLS) * CW, Math.floor(cell / ATLAS_COLS) * CH, RANKS[r] + SUITS[s], fourColor);
    }
  drawBack(g, (BACK_CELL % ATLAS_COLS) * CW, Math.floor(BACK_CELL / ATLAS_COLS) * CH);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
