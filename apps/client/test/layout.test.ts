// Plan 2.6: bet pills never sit on the pot label, at any table size.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { BADGE_HALF, fitTable, heroLayout, project } from "../src/layout/framing";
import { BET_COLUMNS, betLabelSpot, CARD, CHIP, CHIP_GAP, potLabelClash, potLabelSpot, seatSpots, TABLE } from "../src/layout/layout";
import { PUCK } from "../src/scene/table/chipFeel";

describe("betLabelSpot", () => {
  it("never lands on the pot label (2–12 seats, every rotation)", () => {
    for (let count = 2; count <= 12; count++) {
      for (let anchor = 0; anchor < count; anchor++) {
        for (const spot of seatSpots(count, anchor)) {
          expect(potLabelClash(betLabelSpot(spot)), `${count} seats, anchor ${anchor}, seat ${spot.seat}`).toBe(false);
        }
      }
    }
  });

  it("keeps the usual centre-side spot for seats nowhere near the pot label", () => {
    const near = seatSpots(12, 0)[0]; // bottom centre, nearest the camera
    const p = betLabelSpot(near);
    expect(p.z).toBeLessThan(near.bet.z);
  });

  it("flips the far middle seat of a 12-seat table to the outer side of its chips", () => {
    const far = seatSpots(12, 0)[6];
    const p = betLabelSpot(far);
    expect(p.z).toBeLessThan(far.bet.z);
    expect(p.z).toBeLessThan(potLabelSpot(2).z);
  });
});

/** Distance outside the felt edge (negative = on the felt). */
const outside = (p: THREE.Vector3) => Math.hypot(Math.max(Math.abs(p.x) - TABLE.half, 0), p.z) - TABLE.radius;

describe("chips on the felt (F49)", () => {
  it("no chip column touches the rail's brass edge, another column, any cards or a bet (2-12 seats)", () => {
    for (let count = 2; count <= 12; count++) {
      const spots = seatSpots(count, 0);
      for (const s of spots) {
        s.rack.forEach((c, i) => {
          const where = `${count} seats, seat ${s.seat}, column ${i}`;
          expect(outside(c) + CHIP.r, where).toBeLessThan(-0.022); // brassProfile starts 0.022 in
          s.rack.forEach((d, j) => j < i && expect(c.distanceTo(d), `${where} / ${j}`).toBeGreaterThan(CHIP.r * 2));
          if (i >= 6) return; // 7 and 8 columns are rare: only the usual ones must clear the neighbours
          for (const o of spots) {
            // Cards point along the seat's normal: compare in that frame.
            const d = c.clone().sub(o.cards);
            expect(c.distanceTo(o.button), `${where} on seat ${o.seat}'s dealer button`).toBeGreaterThan(CHIP.r + PUCK.r);
            const over = Math.abs(d.dot(o.tangent)) < CARD.w / 2 + 0.046 + CHIP.r && Math.abs(d.dot(o.normal)) < CARD.h / 2 + CHIP.r;
            expect(over, `${where} on seat ${o.seat}'s cards`).toBe(false);
            // A bet's row is up to BET_COLUMNS wide.
            for (let b = 0; b < BET_COLUMNS; b++) {
              const bet = o.bet.clone().addScaledVector(o.tangent, (b - (BET_COLUMNS - 1) / 2) * CHIP_GAP);
              expect(c.distanceTo(bet), `${where} on seat ${o.seat}'s bet`).toBeGreaterThan(CHIP.r * 2);
            }
            if (o.seat !== s.seat) for (const d of o.rack.slice(0, 6)) expect(c.distanceTo(d), `${where} on seat ${o.seat}'s chips`).toBeGreaterThan(CHIP.r * 2);
          }
        });
      }
    }
  });

  it("your own stack stands by the rail in front of you, not out in the middle (2-12 seats)", () => {
    for (let count = 2; count <= 12; count++)
      for (const c of seatSpots(count, 0)[0].rack.slice(0, 6)) expect(outside(c), `${count} seats`).toBeGreaterThan(-0.33);
  });

  it("your own chips and bet are never hidden under your cards or pod", () => {
    for (const [w, h] of [[1280, 720], [1366, 768], [1920, 1080], [1920, 1200]]) {
      const L = heroLayout(w, h);
      for (const count of [2, 6, 9, 12]) {
        const spots = seatSpots(count, 0);
        const f = fitTable(spots, w, h);
        for (const c of [...spots[0].rack.slice(0, 6), spots[0].bet, spots[0].button]) {
          const p = project(f, c, w, h);
          const r = project(f, c.clone().add(new THREE.Vector3(CHIP.r, 0, 0)), w, h).x - p.x;
          const onCards = p.x + r > L.cx - L.spread - L.cardW / 2 && p.y + r > L.cy - L.cardH / 2;
          const onPod = Math.abs(p.x - L.plate.x) < BADGE_HALF.w + r && p.y + r > L.plate.y - BADGE_HALF.h;
          expect(onCards || onPod, `${count} seats ${w}x${h}: ${p.x.toFixed(0)},${p.y.toFixed(0)}`).toBe(false);
        }
      }
    }
  });
});
