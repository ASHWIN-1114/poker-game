// All 52 faces and the back, painted once into one canvas texture (one texture, one draw call
// for every card on the table). Thick ivory stock, rounded corners, jumbo indices.
import * as THREE from "three";
import { FONT, PALETTE, rgba, SUIT_COLORS } from "../theme";

export const ATLAS_COLS = 8;
export const ATLAS_ROWS = 7;
export const BACK_CELL = 52;
const CW = 240;
const CH = 336;

const RANKS = "23456789TJQKA";
const SUITS = "shdc";
const RED = SUIT_COLORS.red;
const BLACK = SUIT_COLORS.black;
const STOCK = PALETTE.ivory;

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

/**
 * Jumbo-index face (plan 2.3, art-direction §7): a huge rank and suit top-left, one big pip (or a framed
 * letter for court cards) bottom-right. Seen from a seat the card is squashed to ~70% height, so
 * everything is oversized and heavy; nothing small carries meaning.
 */
function drawFace(g: CanvasRenderingContext2D, x: number, y: number, card: string) {
  const rank = card[0] === "T" ? "10" : card[0];
  const suit = card[1];
  const color = suit === "h" || suit === "d" ? RED : BLACK;
  const pad = 6;
  roundRect(g, x + pad, y + pad, CW - pad * 2, CH - pad * 2, 22);
  g.fillStyle = STOCK;
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = PALETTE.ivoryEdge;
  g.stroke();
  // Faint inner border, like printed stock.
  roundRect(g, x + 16, y + 16, CW - 32, CH - 32, 14);
  g.lineWidth = 2;
  g.strokeStyle = rgba(PALETTE.brass, 0.35);
  g.stroke();

  g.fillStyle = color;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.save();
  g.translate(x, y);
  // Rank: heavy rounded display face, condensed for "10" so it stays inside the corner.
  g.font = `700 ${rank === "10" ? 104 : 128}px ${FONT.display}`;
  if (rank === "10") {
    g.save();
    g.translate(66, 122);
    g.scale(0.78, 1);
    g.fillText(rank, 0, 0);
    g.restore();
  } else g.fillText(rank, 64, 124);
  g.translate(64, 178);
  suitPath(g, suit, 70);
  g.restore();

  g.save();
  g.translate(x + 156, y + 238);
  if ("JQK".includes(card[0])) {
    roundRect(g, -56, -72, 112, 144, 14);
    g.fillStyle = rgba(PALETTE.brass, 0.16);
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = PALETTE.brass;
    g.stroke();
    g.fillStyle = color;
    g.font = `700 96px ${FONT.display}`;
    g.fillText(card[0], 0, 22);
    g.translate(0, 50);
    suitPath(g, suit, 34);
  } else {
    suitPath(g, suit, card[0] === "A" ? 150 : 124);
  }
  g.restore();
}

function drawBack(g: CanvasRenderingContext2D, x: number, y: number) {
  const pad = 6;
  roundRect(g, x + pad, y + pad, CW - pad * 2, CH - pad * 2, 22);
  g.fillStyle = STOCK;
  g.fill();
  roundRect(g, x + 18, y + 18, CW - 36, CH - 36, 14);
  g.fillStyle = PALETTE.navy;
  g.fill();
  g.save();
  g.clip();
  // Diamond lattice
  g.strokeStyle = rgba(PALETTE.brass, 0.45);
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
  g.strokeStyle = PALETTE.brass;
  g.stroke();
  // Monogram medallion
  g.beginPath();
  g.ellipse(x + CW / 2, y + CH / 2, 52, 60, 0, 0, Math.PI * 2);
  g.fillStyle = PALETTE.navyLo;
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = PALETTE.brass;
  g.stroke();
  g.fillStyle = PALETTE.brass;
  g.font = `600 64px ${FONT.display}`;
  g.textAlign = "center";
  g.fillText("V", x + CW / 2, y + CH / 2 + 22);
}

let atlas: THREE.CanvasTexture | null = null;

export async function cardAtlas(): Promise<THREE.CanvasTexture> {
  if (atlas) return atlas;
  try {
    await Promise.all(["600", "700"].map((w) => document.fonts.load(`${w} 92px "${FONT.displayFamily}"`)));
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
      drawFace(g, (cell % ATLAS_COLS) * CW, Math.floor(cell / ATLAS_COLS) * CH, RANKS[r] + SUITS[s]);
    }
  drawBack(g, (BACK_CELL % ATLAS_COLS) * CW, Math.floor(BACK_CELL / ATLAS_COLS) * CH);
  atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
  return atlas;
}
