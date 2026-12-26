// Camera framing (plan 2.1). The camera always looks down at the table at a fixed pitch from the
// viewer's side; this finds how far back it must sit, and how far to shift it, so that every point
// that matters (the rail, each seat's badge, far-side heads) lands inside the HUD-safe part of the
// screen. Solved exactly per screen size, so the table fills the frame on any aspect ratio.
//
// Pure maths (three.js vectors only, no React), unit-tested in test/framing.test.ts.
import * as THREE from "three";
import { BOARD_SCALE, boardSpot, CARD, TABLE, stadium, type SeatSpot } from "./layout";

const BOARD_Z = boardSpot(0).z;

/** Pixels kept clear on each side of a point (HUD panels plus the point's own on-screen size). */
export interface Pad {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface FramePoint {
  p: THREE.Vector3;
  pad: Pad;
  /** A seat badge: kept out of the action bar's rectangle (see fitTable). */
  badge?: boolean;
}

/**
 * HUD safe zones, in CSS pixels: the contract with the HUD layout (plan 2.6).
 * - The top bar is a full-width strip nothing may enter.
 * - The bottom strip (chat button, action bar, emote button, none of which ever move; `.bottom-center` in styles.css) owns a
 *   rectangle at the bottom centre. Nothing enters it: the near rail stays `railGap` above it, so
 *   the table sits a little higher with air between it and the buttons (Y12 round 2).
 * - Everything else at the bottom, corners included, belongs to the near-side seat badges.
 */
export const SAFE = {
  top: 66,
  side: 14,
  /** Thin bottom margin for the rail and for badges outside the action bar. */
  bottom: 18,
  /** The action bar's rectangle, centred at the bottom of the screen. */
  actionBar: { halfWidth: 296, height: 100 },
  /** Clear space between the top of the bottom strip and the near rail. */
  railGap: 14,
  /** From above only one row of buttons (Deal next hand) sits there: the strip is this tall instead. */
  overviewStrip: 64,
};
/**
 * Your two cards in the hero layer (plan 2.2), in CSS pixels: big, fanned, just above the bottom
 * strip, centred. Shared by HeroHand (drawing), Seats (your nameplate) and fitTable (seat badges
 * keep out of `zone`, like the action bar).
 */
export function heroLayout(width: number, height: number) {
  const cardH = Math.round(Math.min(210, Math.max(120, height * 0.2)));
  const cardW = (cardH * CARD.w) / CARD.h;
  const bottom = height - SAFE.actionBar.height - 12; // lower edge of the pair at rest
  const spread = cardW * 0.36; // each card's centre from the middle
  const lift = 16; // extra rise on hover
  const top = bottom - cardH - lift - 10;
  // Your pod (left) and your cards (right) are centred together as one group (Y12).
  const podW = 2 * BADGE_HALF.w;
  const gap = 10;
  const groupHalf = (2 * (spread + cardW / 2) + gap + podW) / 2;
  return {
    cardH,
    cardW,
    /** Centre of the pair of cards: right of the screen centre, to make room for your pod. */
    cx: width / 2 + (podW + gap) / 2,
    cy: bottom - cardH / 2,
    spread,
    roll: 7 * DEG,
    lift,
    /** Centre of your hand label ("Pair (8s)"), across the bottom of the cards. */
    labelY: bottom - 20,
    /** Centre of your own seat pod (name, stack, timer): to the left of your cards (Y12). */
    plate: { x: width / 2 - groupHalf + BADGE_HALF.w, y: bottom - BADGE_HALF.h - 4 },
    zone: { halfWidth: groupHalf + 12, height: height - top },
  };
}

/** Bottom-centred rectangles no seat badge may enter: the bottom strip and the hero hand. */
export function bottomZones(width: number, height: number) {
  return [{ halfWidth: SAFE.actionBar.halfWidth, height: SAFE.actionBar.height }, heroLayout(width, height).zone];
}

/** Half the size of a seat badge on screen, so the whole badge (not just its centre) is on screen. */
export const BADGE_HALF = { w: 60, h: 32 };

export const FRAMING = {
  /** Vertical field of view, degrees. */
  fov: 30,
  /** How far below horizontal the camera looks while the hand is played: mostly top-down, from your side (Y12). */
  pitch: 60,
  /** Once the betting is over (showdown, award): straight down on the table, every hand readable (Y12). */
  overviewPitch: 86,
};

export interface Framing {
  position: THREE.Vector3;
  target: THREE.Vector3;
  /** Camera to target distance. */
  distance: number;
}

const DEG = Math.PI / 180;

/** The camera's basis for a given pitch: looking towards −z and down. */
export function basis(pitchDeg: number) {
  const p = pitchDeg * DEG;
  const forward = new THREE.Vector3(0, -Math.sin(p), -Math.cos(p));
  const right = new THREE.Vector3(1, 0, 0);
  const up = new THREE.Vector3(0, Math.cos(p), -Math.sin(p));
  return { forward, right, up };
}

/**
 * Smallest pull-back D (and the lateral shift) so that, along one screen axis, every point fits.
 * `x` is each point's coordinate along the axis, `w` its depth along the view direction, and `tA`/`tB`
 * the tangent of the half-angle available towards + and − on that axis for that point.
 * A point fits when −tB·(D + w) ≤ x − c ≤ tA·(D + w).
 */
function solveAxis(x: number[], w: number[], tA: number[], tB: number[]) {
  let D = -Infinity;
  for (let i = 0; i < x.length; i++)
    for (let j = 0; j < x.length; j++) {
      // x_i − tA_i (D + w_i) ≤ x_j + tB_j (D + w_j)
      const need = (x[i] - x[j] - tA[i] * w[i] - tB[j] * w[j]) / (tA[i] + tB[j]);
      if (need > D) D = need;
    }
  return D;
}

function centreAxis(D: number, x: number[], w: number[], tA: number[], tB: number[]) {
  let lo = -Infinity;
  let hi = Infinity;
  for (let i = 0; i < x.length; i++) {
    lo = Math.max(lo, x[i] - tA[i] * (D + w[i]));
    hi = Math.min(hi, x[i] + tB[i] * (D + w[i]));
  }
  return (lo + hi) / 2;
}

/** Fit the camera so all points are inside their padded safe area of a width × height screen. */
export function fitCamera(points: FramePoint[], width: number, height: number, fov = FRAMING.fov, pitch = FRAMING.pitch): Framing {
  const { forward, right, up } = basis(pitch);
  const tanV = Math.tan((fov * DEG) / 2);
  const tanH = tanV * (width / height);
  // Half-angle tangents left over on each side once a point's padding is taken off the screen.
  const frac = (px: number, size: number) => Math.max(0.05, 1 - (2 * px) / size);
  const xs = points.map((q) => q.p.dot(right));
  const ys = points.map((q) => q.p.dot(up));
  const ws = points.map((q) => q.p.dot(forward));
  const tR = points.map((q) => tanH * frac(q.pad.right, width));
  const tL = points.map((q) => tanH * frac(q.pad.left, width));
  const tT = points.map((q) => tanV * frac(q.pad.top, height));
  const tBt = points.map((q) => tanV * frac(q.pad.bottom, height));

  const minDepth = 0.3; // keep everything comfortably in front of the near plane
  const D = Math.max(
    solveAxis(xs, ws, tR, tL),
    solveAxis(ys, ws, tT, tBt),
    ...ws.map((w) => minDepth - w),
  );
  const cx = centreAxis(D, xs, ws, tR, tL);
  const cy = centreAxis(D, ys, ws, tT, tBt);
  const position = right.clone().multiplyScalar(cx).addScaledVector(up, cy).addScaledVector(forward, -D);
  // Orbit around where the view axis meets the felt.
  const distance = -position.y / forward.y;
  const target = position.clone().addScaledVector(forward, distance);
  return { position, target, distance };
}

/** Project a point with the fitted camera to screen pixels (for tests and debugging). */
export function project(f: Framing, p: THREE.Vector3, width: number, height: number, fov = FRAMING.fov) {
  const cam = new THREE.PerspectiveCamera(fov, width / height, 0.05, 50);
  cam.position.copy(f.position);
  cam.lookAt(f.target);
  cam.updateMatrixWorld();
  const v = p.clone().project(cam);
  return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height };
}

/** The result banner's largest size on screen (styles.css `.banner`: max-width, tier-7 height). */
export const BANNER = { w: 460, h: 100, gap: 10 };

/**
 * Where the result banner's lower edge goes: just above the board, on the far felt. Badges sit
 * outside the rail, so this never covers a seat (the old fixed 17% sat on far-top badges at 8+
 * seats), and it leaves the board itself readable. Never higher than the top bar allows.
 */
export function bannerBottom(f: Framing, width: number, height: number, fov = FRAMING.fov) {
  const boardTop = project(f, new THREE.Vector3(0, 0, BOARD_Z - (CARD.h * BOARD_SCALE) / 2), width, height, fov).y;
  return Math.max(SAFE.top + BANNER.h + BANNER.gap, boardTop - BANNER.gap);
}

const pad = (top: number, bottom: number, side: number): Pad => ({ top, bottom, left: side, right: side });
const badgePad = (bottom: number = SAFE.bottom) => pad(SAFE.top + BADGE_HALF.h, bottom + BADGE_HALF.h, SAFE.side + BADGE_HALF.w);

/**
 * Fit the camera to a table. A badge that would sit above a bottom zone (the strip, the hero hand)
 * must clear it; badges beside them may go lower. Which badges are above a zone depends on the fit,
 * so this re-fits until nothing changes. It always settles: clearance is only ever added, and moving
 * the camera closer only pushes badges outwards.
 */
export function fitTable(spots: SeatSpot[], width: number, height: number, fov = FRAMING.fov, pitch = FRAMING.pitch, overview = false): Framing {
  const pts = framePoints(spots, overview);
  // From above, your cards lie on the table with everyone's: only the bottom strip stays reserved.
  const zones = overview ? [{ halfWidth: SAFE.actionBar.halfWidth, height: SAFE.overviewStrip }] : bottomZones(width, height);
  let f = fitCamera(pts, width, height, fov, pitch);
  for (let pass = 0; pass < 8; pass++) {
    let changed = false;
    for (const q of pts) {
      if (!q.badge) continue;
      const x = project(f, q.p, width, height, fov).x;
      let need = SAFE.bottom;
      for (const z of zones) if (Math.abs(x - width / 2) < z.halfWidth + BADGE_HALF.w) need = Math.max(need, z.height);
      // Only ever add clearance, never take it away, so the loop can't flip back and forth.
      if (need + BADGE_HALF.h > q.pad.bottom) {
        q.pad = badgePad(need);
        changed = true;
      }
    }
    if (!changed) break;
    f = fitCamera(pts, width, height, fov, pitch);
  }
  return f;
}

/** The overview home (Y12): straight down on the whole table, your own seat included. */
export const fitOverview = (spots: SeatSpot[], width: number, height: number) => fitTable(spots, width, height, FRAMING.fov, FRAMING.overviewPitch, true);

/** Everything that must stay on screen for a table with these seat spots (`overview`: your own badge too). */
export function framePoints(spots: SeatSpot[], overview = false): FramePoint[] {
  const out: FramePoint[] = [];
  const railPad = pad(SAFE.top, overview ? SAFE.overviewStrip : SAFE.actionBar.height + SAFE.railGap, SAFE.side);
  for (let i = 0; i < 32; i++) {
    const { p } = stadium(i / 32, TABLE.rail);
    out.push({ p: p.setY(TABLE.railHeight), pad: railPad });
  }
  for (const s of spots) {
    if (s.t === 0 && !overview) continue; // the viewer's own seat: badge and cards belong to the hero layer (2.2)
    out.push({ p: (overview ? s.badgeAbove : s.badge).clone(), pad: badgePad(), badge: true });
  }
  return out;
}
