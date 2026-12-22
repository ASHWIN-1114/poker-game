// S3: dust motes stay inside the light cone; blob shadows sit under real piles only.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { POT_SPOT, seatSpots } from "../src/layout/layout";
import { BLOB_CAP, blobSpots, CONE, coneRadiusAt, MOTES, motePosition, seedMotes } from "../src/scene/backdrop/backdropMath";

describe("backdrop", () => {
  it("the cone narrows from the felt up to the key light", () => {
    expect(coneRadiusAt(CONE.bottom)).toBeCloseTo(CONE.rBottom);
    expect(coneRadiusAt(CONE.top)).toBeCloseTo(CONE.rTop);
    expect(coneRadiusAt(1)).toBeLessThan(coneRadiusAt(0.5));
  });

  it("motes are deterministic and never leave the cone or their height band", () => {
    const m = seedMotes();
    expect(m).toEqual(seedMotes());
    const p = new THREE.Vector3();
    for (const t of [0, 3.3, 47, 600]) {
      for (let i = 0; i < MOTES.count; i++) {
        motePosition(m, i, t, p);
        expect(p.y).toBeGreaterThanOrEqual(MOTES.low - 1e-6);
        expect(p.y).toBeLessThanOrEqual(MOTES.high + 1e-6);
        expect(Math.hypot(p.x, p.z)).toBeLessThanOrEqual(coneRadiusAt(p.y) * MOTES.fill + 1e-6);
      }
    }
  });

  it("puts blobs under seated stacks, bets and the pot only", () => {
    const spots = seatSpots(9, 0);
    const seats = [
      { seat: 0, memberId: "a", stack: 1000, bet: 50 },
      { seat: 1, memberId: "b", stack: 0, bet: 0 },
      { seat: 2, memberId: null, stack: 500, bet: 0 },
    ];
    const blobs = blobSpots(seats, 75, spots);
    expect(blobs.map((b) => b.pos)).toEqual([spots[0].stack, spots[0].bet, POT_SPOT]);
    expect(blobSpots(seats, 0, spots)).toHaveLength(2);
  });

  it("caps blobs at the instance count even at 15 seats", () => {
    const spots = seatSpots(15, 0);
    const seats = spots.map((s) => ({ seat: s.seat, memberId: `m${s.seat}`, stack: 1, bet: 1 }));
    expect(blobSpots(seats, 1, spots).length).toBeLessThanOrEqual(BLOB_CAP);
    expect(blobSpots(seats, 1, spots)).toHaveLength(31);
  });
});
