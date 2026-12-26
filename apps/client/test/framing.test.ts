// Camera framing (plan 2.1): at every laptop size and table size, everything that matters is on
// screen inside the HUD-safe area, and the table fills the frame (no big wasted margins).
import { describe, expect, it } from "vitest";
import { BADGE_HALF, BANNER, bannerBottom, bottomZones, fitCamera, fitOverview, fitTable, framePoints, FRAMING, heroLayout, project, SAFE } from "../src/layout/framing";
import * as THREE from "three";
import { BOARD_SCALE, boardSpot, CARD, HAND_ABOVE, seatSpots, TABLE } from "../src/layout/layout";

const SIZES: [number, number][] = [
  [1280, 720],
  [1366, 768],
  [1536, 864],
  [1920, 1080],
  [1920, 1200],
];
const TABLES = [2, 3, 8, 9, 10, 12];

describe("fitCamera", () => {
  for (const [w, h] of SIZES)
    for (const n of TABLES)
      it(`${n} seats at ${w}×${h}: every point inside its safe area`, () => {
        const pts = framePoints(seatSpots(n, 0));
        const f = fitCamera(pts, w, h);
        for (const q of pts) {
          const s = project(f, q.p, w, h);
          expect(s.x).toBeGreaterThanOrEqual(q.pad.left - 0.5);
          expect(s.x).toBeLessThanOrEqual(w - q.pad.right + 0.5);
          expect(s.y).toBeGreaterThanOrEqual(q.pad.top - 0.5);
          expect(s.y).toBeLessThanOrEqual(h - q.pad.bottom + 0.5);
        }
      });

  it("is tight: some point touches each limiting edge (no wasted zoom)", () => {
    for (const [w, h] of SIZES)
      for (const n of TABLES) {
        const pts = framePoints(seatSpots(n, 0));
        const f = fitCamera(pts, w, h);
        // Slack to each edge, for the tightest point on that edge.
        let left = Infinity, right = Infinity, top = Infinity, bottom = Infinity;
        for (const q of pts) {
          const s = project(f, q.p, w, h);
          left = Math.min(left, s.x - q.pad.left);
          right = Math.min(right, w - q.pad.right - s.x);
          top = Math.min(top, s.y - q.pad.top);
          bottom = Math.min(bottom, h - q.pad.bottom - s.y);
        }
        // Either both horizontal edges or both vertical edges are touched.
        const hTight = left < 1 && right < 1;
        const vTight = top < 1 && bottom < 1;
        expect(hTight || vTight, `${n} seats ${w}×${h}: l${left.toFixed(1)} r${right.toFixed(1)} t${top.toFixed(1)} b${bottom.toFixed(1)}`).toBe(true);
      }
  });

  it("the table is centred left to right", () => {
    const f = fitCamera(framePoints(seatSpots(9, 0)), 1920, 1080);
    expect(Math.abs(f.position.x)).toBeLessThan(1e-6);
    expect(Math.abs(f.target.x)).toBeLessThan(1e-6);
  });

  it("the target is on the felt plane", () => {
    const f = fitCamera(framePoints(seatSpots(9, 0)), 1366, 768);
    expect(Math.abs(f.target.y)).toBeLessThan(1e-9);
    expect(f.distance).toBeGreaterThan(0);
  });

  for (const [w, h] of SIZES)
    for (const n of TABLES)
      it(`${n} seats at ${w}×${h}: no badge over the action bar or your cards`, () => {
        const spots = seatSpots(n, 0);
        const f = fitTable(spots, w, h);
        for (const s of spots) {
          if (s.t === 0) continue;
          const p = project(f, s.badge, w, h);
          expect(p.y + BADGE_HALF.h, `seat ${s.seat}`).toBeLessThanOrEqual(h - SAFE.bottom + 0.5);
          expect(p.y - BADGE_HALF.h).toBeGreaterThanOrEqual(SAFE.top - 0.5);
          for (const z of bottomZones(w, h)) {
            const over = Math.abs(p.x - w / 2) < z.halfWidth + BADGE_HALF.w;
            if (over) expect(p.y + BADGE_HALF.h, `seat ${s.seat} over a ${z.halfWidth}×${z.height} zone`).toBeLessThanOrEqual(h - z.height + 0.5);
          }
        }
      });

  // Y12 (too much black round the table): up to 10 seats the rail spans ≥ 66% of the screen width at
  // every size, 11–12 seats ≥ 64%.
  it("the table fills the frame (≥ 66% wide up to 10 seats, ≥ 64% at 12) and board cards are big (≥ 44 px wide up to 10 seats, ≥ 40 at 12)", () => {
    const rows: string[] = [];
    for (const [w, h] of SIZES)
      for (const n of TABLES) {
        const f = fitTable(seatSpots(n, 0), w, h);
        const edge = TABLE.half + TABLE.radius + TABLE.rail;
        const fill = (project(f, new THREE.Vector3(edge, 0, 0), w, h).x - project(f, new THREE.Vector3(-edge, 0, 0), w, h).x) / w;
        const bw = (CARD.w * BOARD_SCALE) / 2;
        const card = project(f, new THREE.Vector3(bw, 0, 0), w, h).x - project(f, new THREE.Vector3(-bw, 0, 0), w, h).x;
        rows.push(`${n}p ${w}x${h}: fill ${fill.toFixed(2)} card ${card.toFixed(0)}px`);
        expect(fill, rows.at(-1)).toBeGreaterThanOrEqual(n <= 10 ? 0.66 : 0.64);
        expect(card, rows.at(-1)).toBeGreaterThanOrEqual(n <= 10 ? 44 : 40);
      }
  });
});

describe("overview (Y12: straight down once the betting is over)", () => {
  for (const [w, h] of SIZES)
    for (const n of TABLES)
      it(`${n} seats at ${w}×${h}: every badge (yours too) on screen, clear of the buttons, each other and the hands, which are bigger than in play`, () => {
        const spots = seatSpots(n, 0);
        const f = fitOverview(spots, w, h);
        const fov = FRAMING.fov;
        for (const s of spots) {
          const p = project(f, s.badgeAbove, w, h, fov);
          for (const o of spots) {
            if (o.seat <= s.seat) continue;
            const q = project(f, o.badgeAbove, w, h, fov);
            expect(Math.abs(p.x - q.x) >= 2 * BADGE_HALF.w || Math.abs(p.y - q.y) >= 2 * BADGE_HALF.h, `badges ${s.seat} and ${o.seat}`).toBe(true);
          }
          expect(p.x - BADGE_HALF.w).toBeGreaterThanOrEqual(SAFE.side - 0.5);
          expect(p.x + BADGE_HALF.w).toBeLessThanOrEqual(w - SAFE.side + 0.5);
          expect(p.y - BADGE_HALF.h, `seat ${s.seat}`).toBeGreaterThanOrEqual(SAFE.top - 0.5);
          const overBar = Math.abs(p.x - w / 2) < SAFE.actionBar.halfWidth + BADGE_HALF.w;
          expect(p.y + BADGE_HALF.h, `seat ${s.seat}`).toBeLessThanOrEqual(h - (overBar ? SAFE.overviewStrip : SAFE.bottom) + 0.5);
        }
        // The point of the move (F49): hands read better from above than from your seat, the board as well.
        const board = (g: typeof f) => project(g, boardSpot(4), w, h).x - project(g, boardSpot(0), w, h).x;
        const ratio = board(f) / board(fitTable(spots, w, h));
        expect(ratio).toBeGreaterThanOrEqual(0.9);
        expect(ratio * HAND_ABOVE.scale).toBeGreaterThanOrEqual(1.15);
        // No pod covers a turned-up hand (both cards, a few px of card stock may touch).
        const hw = (CARD.w / 2 + HAND_ABOVE.fan) * HAND_ABOVE.scale;
        const hh = (CARD.h / 2) * HAND_ABOVE.scale;
        for (const s of spots) {
          const c = s.cards.clone().addScaledVector(s.normal, -HAND_ABOVE.inward);
          const a = project(f, c.clone().add(new THREE.Vector3(-hw, 0, -hh)), w, h);
          const b = project(f, c.clone().add(new THREE.Vector3(hw, 0, hh)), w, h);
          for (const o of spots) {
            const p = project(f, o.badgeAbove, w, h);
            const dx = Math.min(b.x, p.x + BADGE_HALF.w) - Math.max(a.x, p.x - BADGE_HALF.w);
            const dy = Math.min(b.y, p.y + BADGE_HALF.h) - Math.max(a.y, p.y - BADGE_HALF.h);
            expect(Math.min(dx, dy), `seat ${o.seat}'s pod on seat ${s.seat}'s hand`).toBeLessThanOrEqual(8);
          }
        }
      });
});

describe("bannerBottom", () => {
  // The result banner (plan S9): under the top bar, over no seat badge, above the board.
  for (const [w, h] of SIZES)
    for (const n of TABLES)
      it(`${n} seats at ${w}×${h}: clear of the top bar, every badge and the board`, () => {
        const spots = seatSpots(n, 0);
        const f = fitTable(spots, w, h);
        const bottom = bannerBottom(f, w, h);
        const box = { left: w / 2 - BANNER.w / 2, right: w / 2 + BANNER.w / 2, top: bottom - BANNER.h, bottom };
        expect(box.top).toBeGreaterThanOrEqual(SAFE.top);
        for (const s of spots) {
          if (s.t === 0) continue; // near pods sit below the board
          const p = project(f, s.badge, w, h);
          const hit = box.left < p.x + BADGE_HALF.w && p.x - BADGE_HALF.w < box.right && box.top < p.y + BADGE_HALF.h && p.y - BADGE_HALF.h < box.bottom;
          expect(hit, `seat ${s.seat} badge at ${p.x.toFixed(0)},${p.y.toFixed(0)}`).toBe(false);
        }
        const boardTop = project(f, new THREE.Vector3(0, 0, boardSpot(0).z - (CARD.h * BOARD_SCALE) / 2), w, h).y;
        expect(bottom).toBeLessThanOrEqual(boardTop);
      });
});

describe("heroLayout", () => {
  for (const [w, h] of SIZES)
    it(`${w}×${h}: your cards are big, on screen and above the bottom strip`, () => {
      const L = heroLayout(w, h);
      expect(L.cardH).toBeGreaterThanOrEqual(120);
      expect(L.cardH / h).toBeGreaterThanOrEqual(0.17);
      // Lifted pair stays on screen; resting pair stays clear of the strip.
      expect(L.cy - L.cardH / 2 - L.lift).toBeGreaterThan(SAFE.top);
      expect(L.cy + L.cardH / 2).toBeLessThanOrEqual(h - SAFE.actionBar.height);
      expect(L.zone.halfWidth).toBeLessThanOrEqual(SAFE.actionBar.halfWidth);
      expect(h - L.zone.height).toBeLessThanOrEqual(L.cy - L.cardH / 2 - L.lift);
    });
});

describe("seat pod helpers", () => {
  it("monogram takes the first letters of two words", async () => {
    const { monogram } = await import("../src/shared/format");
    expect(monogram("Ada Lovelace")).toBe("AL");
    expect(monogram("  bob ")).toBe("B");
    expect(monogram("Jean Luc Picard")).toBe("JL");
    expect(monogram("")).toBe("?");
  });
  it("darkTextOn picks dark ink on light accents only", async () => {
    const { darkTextOn } = await import("../src/shared/format");
    expect(darkTextOn("#f5c04a")).toBe(true);
    expect(darkTextOn("#ffffff")).toBe(true);
    expect(darkTextOn("#1d2b53")).toBe(false);
    expect(darkTextOn("not a colour")).toBe(false);
  });
});
