// Procedural canvas textures: card faces/backs and per-theme surfaces. Cached for the session.
import * as THREE from "three";
import type { Theme } from "./themes";

const cache = new Map<string, THREE.Texture>();

function canvasTex(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  cache.set(key, tex);
  return tex;
}

const SUITS: Record<string, string> = { s: "♠", h: "♥", d: "♦", c: "♣" };

export function cardFace(t: Theme, code: string) {
  return canvasTex(`face:${t.id}:${code}`, 256, 366, (g) => {
    const W = 256;
    const H = 366;
    const rank = code[0] === "T" ? "10" : code[0];
    const suit = SUITS[code[1]];
    const ink = code[1] === "h" || code[1] === "d" ? t.cardRed : t.cardInk;
    g.fillStyle = t.cardFace;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = t.id === "tavern" ? "#B89B6A" : t.cardBack;
    g.globalAlpha = 0.35;
    g.lineWidth = 5;
    g.strokeRect(14, 14, W - 28, H - 28);
    g.globalAlpha = 1;
    g.fillStyle = ink;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const corner = () => {
      g.font = t.font(58);
      g.fillText(rank, 44, 52);
      g.font = t.font(44);
      g.fillText(suit, 44, 100);
    };
    corner();
    g.save();
    g.translate(W, H);
    g.rotate(Math.PI);
    corner();
    g.restore();
    if ("JQKA".includes(rank)) {
      g.font = t.font(150);
      g.fillText(rank, W / 2 + 6, H / 2 - 12);
      g.font = t.font(64);
      g.fillText(suit, W / 2 + 6, H / 2 + 88);
    } else {
      g.font = t.font(170);
      g.fillText(suit, W / 2 + 6, H / 2 + 6);
    }
  });
}

export function cardBack(t: Theme) {
  return canvasTex(`back:${t.id}`, 256, 366, (g) => {
    const W = 256;
    const H = 366;
    g.fillStyle = t.cardBack;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = t.cardBack2;
    g.lineWidth = 12;
    g.strokeRect(18, 18, W - 36, H - 36);
    g.fillStyle = t.cardBack2;
    g.strokeStyle = t.cardBack2;
    const cx = W / 2;
    const cy = H / 2;
    if (t.id === "gameshow") {
      for (let i = 0; i < 16; i++) {
        g.save();
        g.translate(cx, cy);
        g.rotate((i * Math.PI) / 8);
        g.globalAlpha = i % 2 ? 0.25 : 0.55;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(-18, -160);
        g.lineTo(18, -160);
        g.fill();
        g.restore();
      }
      g.globalAlpha = 1;
      g.fillStyle = "#E9B949";
      g.beginPath();
      g.arc(cx, cy, 42, 0, Math.PI * 2);
      g.fill();
    } else if (t.id === "tavern") {
      g.globalAlpha = 0.25;
      for (let y = 40; y < H - 30; y += 26) {
        for (let x = 40; x < W - 30; x += 26) {
          g.beginPath();
          g.arc(x, y, 4, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.globalAlpha = 1;
      g.fillStyle = "#7D2A33";
      g.beginPath();
      g.arc(cx, cy, 56, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#C9A14A";
      g.font = t.font(64);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("♣", cx, cy + 4);
    } else if (t.id === "paper") {
      g.globalAlpha = 0.6;
      for (let y = 44; y < H - 30; y += 30) {
        for (let x = 44 + ((y / 30) % 2) * 15; x < W - 30; x += 30) {
          g.beginPath();
          g.arc(x, y, 6, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.globalAlpha = 1;
    } else {
      g.lineWidth = 8;
      g.beginPath();
      g.arc(cx, cy, 46, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(cx, cy, 92, 26, -0.4, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = "#FFFDF7";
      for (let i = 0; i < 14; i++) {
        g.beginPath();
        g.arc(30 + ((i * 97) % 200), 36 + ((i * 61) % 300), 3, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}

export function paperGrain() {
  return canvasTex("grain", 256, 256, (g) => {
    const img = g.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 228 + Math.random() * 27;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, [3, 3]);
}

export function woodPlanks() {
  return canvasTex("planks", 512, 512, (g) => {
    for (let i = 0; i < 8; i++) {
      const l = 70 + ((i * 37) % 30);
      g.fillStyle = `hsl(25, 38%, ${l / 3}%)`;
      g.fillRect(0, i * 64, 512, 64);
      g.fillStyle = "rgba(0,0,0,0.25)";
      g.fillRect(0, i * 64, 512, 3);
      g.strokeStyle = "rgba(0,0,0,0.08)";
      for (let k = 0; k < 6; k++) {
        g.beginPath();
        g.moveTo(0, i * 64 + 10 + k * 9);
        g.bezierCurveTo(160, i * 64 + 4 + k * 9, 340, i * 64 + 18 + k * 9, 512, i * 64 + 10 + k * 9);
        g.stroke();
      }
    }
  }, [4, 4]);
}

export function stripes(a: string, b: string) {
  return canvasTex(`stripes:${a}:${b}`, 256, 16, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? a : b;
      g.fillRect(i * 32, 0, 32, 16);
    }
  }, [6, 1]);
}

export function nebula() {
  return canvasTex("nebula", 512, 512, (g) => {
    const grd = g.createRadialGradient(256, 256, 20, 256, 256, 256);
    grd.addColorStop(0, "#F7C9E3");
    grd.addColorStop(0.45, "#A99BE6");
    grd.addColorStop(1, "#4D4F8F");
    g.fillStyle = grd;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6; i++) {
      const x = 80 + ((i * 131) % 360);
      const y = 90 + ((i * 89) % 330);
      const c = g.createRadialGradient(x, y, 0, x, y, 120);
      c.addColorStop(0, i % 2 ? "rgba(159,245,220,0.45)" : "rgba(255,190,160,0.45)");
      c.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = c;
      g.fillRect(0, 0, 512, 512);
    }
    g.fillStyle = "#FFFFFF";
    for (let i = 0; i < 140; i++) {
      g.globalAlpha = 0.4 + Math.random() * 0.6;
      g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    g.globalAlpha = 1;
    // planet
    g.fillStyle = "#FFB49A";
    g.beginPath();
    g.arc(370, 160, 46, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#FFE7C7";
    g.lineWidth = 6;
    g.beginPath();
    g.ellipse(370, 160, 84, 18, -0.35, 0, Math.PI * 2);
    g.stroke();
  });
}

let ramp: THREE.DataTexture | null = null;
export function toonRamp() {
  if (ramp) return ramp;
  const data = new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]);
  ramp = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  return ramp;
}
