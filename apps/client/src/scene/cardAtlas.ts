// All 52 faces and the back, painted once into one canvas texture (one texture, one draw call
// for every card on the table). Thick cream stock, rounded corners, big indices.
import * as THREE from "three";

export const ATLAS_COLS = 8;
export const ATLAS_ROWS = 7;
export const BACK_CELL = 52;
const CW = 240;
const CH = 336;

const RANKS = "23456789TJQKA";
const SUITS = "shdc";
const RED = "#B8322C";
const BLACK = "#1E1A1C";

export const cardCell = (c: string) => SUITS.indexOf(c[1]) * 13 + RANKS.indexOf(c[0]);

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Suit shapes drawn as paths so they look the same on every machine. Centred at 0,0, size ≈ s. */
function suitPath(g: CanvasRenderingContext2D, suit: string, s: number) {
  g.beginPath();
  const k = s / 100;
  if (suit === "h") {
    g.moveTo(0, 38 * k);
    g.bezierCurveTo(-60 * k, -6 * k, -46 * k, -52 * k, -22 * k, -48 * k);
    g.bezierCurveTo(-8 * k, -46 * k, 0, -34 * k, 0, -26 * k);
    g.bezierCurveTo(0, -34 * k, 8 * k, -46 * k, 22 * k, -48 * k);
    g.bezierCurveTo(46 * k, -52 * k, 60 * k, -6 * k, 0, 38 * k);
  } else if (suit === "d") {
    g.moveTo(0, -50 * k);
    g.quadraticCurveTo(18 * k, -22 * k, 38 * k, 0);
    g.quadraticCurveTo(18 * k, 22 * k, 0, 50 * k);
    g.quadraticCurveTo(-18 * k, 22 * k, -38 * k, 0);
    g.quadraticCurveTo(-18 * k, -22 * k, 0, -50 * k);
  } else if (suit === "s") {
    g.moveTo(0, -50 * k);
    g.bezierCurveTo(-30 * k, -18 * k, -58 * k, 0, -42 * k, 22 * k);
    g.bezierCurveTo(-30 * k, 36 * k, -12 * k, 30 * k, -6 * k, 20 * k);
    g.quadraticCurveTo(-8 * k, 40 * k, -20 * k, 48 * k);
    g.lineTo(20 * k, 48 * k);
    g.quadraticCurveTo(8 * k, 40 * k, 6 * k, 20 * k);
    g.bezierCurveTo(12 * k, 30 * k, 30 * k, 36 * k, 42 * k, 22 * k);
    g.bezierCurveTo(58 * k, 0, 30 * k, -18 * k, 0, -50 * k);
  } else {
    // club: three balls and a stem
    const ball = (x: number, y: number) => {
      g.moveTo(x + 21 * k, y);
      g.arc(x, y, 21 * k, 0, Math.PI * 2);
    };
    ball(0, -26 * k);
    ball(-24 * k, 10 * k);
    ball(24 * k, 10 * k);
    g.moveTo(-6 * k, 4 * k);
    g.quadraticCurveTo(-6 * k, 38 * k, -20 * k, 48 * k);
    g.lineTo(20 * k, 48 * k);
    g.quadraticCurveTo(6 * k, 38 * k, 6 * k, 4 * k);
    g.closePath();
  }
  g.fill();
}

function drawFace(g: CanvasRenderingContext2D, x: number, y: number, card: string) {
  const rank = card[0] === "T" ? "10" : card[0];
  const suit = card[1];
  const color = suit === "h" || suit === "d" ? RED : BLACK;
  const pad = 6;
  roundRect(g, x + pad, y + pad, CW - pad * 2, CH - pad * 2, 22);
  g.fillStyle = "#F4EAD5";
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = "#D8C7A4";
  g.stroke();

  g.fillStyle = color;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  // Big index, top-left (readable across the table), and small mirrored one bottom-right.
  const index = (flip: boolean) => {
    g.save();
    if (flip) {
      g.translate(x + CW, y + CH);
      g.rotate(Math.PI);
    } else g.translate(x, y);
    g.font = `700 ${rank === "10" ? 64 : 84}px "Fraunces Variable", Georgia, serif`;
    g.fillText(rank, 48, 98);
    g.translate(48, 140);
    suitPath(g, suit, 46);
    g.restore();
  };
  index(false);
  index(true);

  // Centre: one big pip, or a framed letter for court cards.
  g.save();
  g.translate(x + CW / 2, y + CH / 2);
  if ("JQK".includes(card[0])) {
    roundRect(g, -44, -70, 88, 140, 12);
    g.lineWidth = 4;
    g.strokeStyle = "#C8A15A";
    g.stroke();
    g.font = `600 84px "Fraunces Variable", Georgia, serif`;
    g.fillText(card[0], 0, 18);
    g.translate(0, 44);
    suitPath(g, suit, 30);
  } else {
    suitPath(g, suit, card[0] === "A" ? 120 : 92);
  }
  g.restore();
}

function drawBack(g: CanvasRenderingContext2D, x: number, y: number) {
  const pad = 6;
  roundRect(g, x + pad, y + pad, CW - pad * 2, CH - pad * 2, 22);
  g.fillStyle = "#F4EAD5";
  g.fill();
  roundRect(g, x + 18, y + 18, CW - 36, CH - 36, 14);
  g.fillStyle = "#6B2E2A";
  g.fill();
  g.save();
  g.clip();
  // Diamond lattice
  g.strokeStyle = "rgba(200,161,90,0.45)";
  g.lineWidth = 2;
  for (let i = -CH; i < CW + CH; i += 22) {
    g.beginPath();
    g.moveTo(x + i, y);
    g.lineTo(x + i + CH, y + CH);
    g.moveTo(x + i, y + CH);
    g.lineTo(x + i + CH, y);
    g.stroke();
  }
  g.restore();
  roundRect(g, x + 26, y + 26, CW - 52, CH - 52, 10);
  g.lineWidth = 3;
  g.strokeStyle = "#C8A15A";
  g.stroke();
  // Monogram medallion
  g.beginPath();
  g.ellipse(x + CW / 2, y + CH / 2, 52, 60, 0, 0, Math.PI * 2);
  g.fillStyle = "#4E2422";
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = "#C8A15A";
  g.stroke();
  g.fillStyle = "#C8A15A";
  g.font = `600 64px "Fraunces Variable", Georgia, serif`;
  g.textAlign = "center";
  g.fillText("V", x + CW / 2, y + CH / 2 + 22);
}

let atlas: THREE.CanvasTexture | null = null;

export async function cardAtlas(): Promise<THREE.CanvasTexture> {
  if (atlas) return atlas;
  try {
    await Promise.all([document.fonts.load('700 92px "Fraunces Variable"'), document.fonts.load('600 92px "Fraunces Variable"')]);
  } catch {
    /* fall back to Georgia */
  }
  const canvas = document.createElement("canvas");
  canvas.width = CW * ATLAS_COLS;
  canvas.height = CH * ATLAS_ROWS;
  const g = canvas.getContext("2d")!;
  for (let s = 0; s < 4; s++)
    for (let r = 0; r < 13; r++) {
      const cell = s * 13 + r;
      drawFace(g, (cell % ATLAS_COLS) * CW, Math.floor(cell / ATLAS_COLS) * CH, RANKS[r] + SUITS[s]);
    }
  drawBack(g, (BACK_CELL % ATLAS_COLS) * CW, Math.floor(BACK_CELL / ATLAS_COLS) * CH);
  atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
  return atlas;
}
