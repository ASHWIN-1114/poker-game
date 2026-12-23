// Plan 2.6: bet pills never sit on the pot label, at any table size.
import { describe, expect, it } from "vitest";
import { betLabelSpot, potLabelClash, potLabelSpot, seatSpots } from "../src/layout/layout";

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

describe("your own bet", () => {
  it("sits beside your cards, not in front of them under the hero hand", async () => {
    const { seatSpots, CARD } = await import("../src/layout/layout");
    for (const count of [2, 6, 9, 12]) {
      const me = seatSpots(count, 0)[0];
      const side = me.bet.clone().sub(me.cards).dot(me.tangent);
      expect(Math.abs(side)).toBeGreaterThan(CARD.w * 2);
    }
  });
});
