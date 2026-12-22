// Every chip in one InstancedMesh (stacks, bets, the pot and chips in flight): one draw call.
// The edge spots and face inlay are drawn procedurally in the shader, tinted per instance.
// Piles at rest are built by chipBreakdown (shared/chips.ts), so they always add up to their label
// exactly (plan 2.4). Chips in flight are only a gesture: a handful, whatever the amount.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { useApp } from "../../state/store";
import { useStage, type Stage } from "../../state/stage";
import { chipBreakdown, splitPot } from "../../shared/chips";
import { CHIP, POT_SPOT, potPileColumns, potPileSpot, type SeatSpot } from "../../layout/layout";
import { Mover } from "../../anim/motion";

/** Colour per chip value, in CHIP_VALUES order (5k, 1k, 500, 100, 25, 5, 1). */
const CHIP_COLORS = ["#C8A15A", "#6A3E8C", "#2A2628", "#2F7A4E", "#2F5C9A", "#B8322C", "#E8E0CE"];
const COLORS = CHIP_COLORS.map((c) => new THREE.Color(c));
const PILE_CAP = 1400;
const FLIERS = 72;
const COLUMN = 12;

/** The pot's piles: main pot first, then side pots, from the server's pot list. */
const viewPots = () => useApp.getState().view?.hand?.pot.pots ?? [];

function chipGeometry() {
  const side = new THREE.CylinderGeometry(CHIP.r, CHIP.r, CHIP.h, 32, 1, true);
  const top = new THREE.CircleGeometry(CHIP.r, 32);
  top.rotateX(-Math.PI / 2);
  top.translate(0, CHIP.h / 2, 0);
  const bottom = new THREE.CircleGeometry(CHIP.r, 32);
  bottom.rotateX(Math.PI / 2);
  bottom.translate(0, -CHIP.h / 2, 0);
  const part = (g: THREE.BufferGeometry, v: number) =>
    g.setAttribute("aPart", new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(v), 1));
  part(side, 0);
  part(top, 1);
  part(bottom, 1);
  const g = mergeGeometries([side, top, bottom])!;
  g.translate(0, CHIP.h / 2, 0); // rest on y = 0
  return g;
}

function chipMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aPart;\nvarying float vPart;\nvarying vec2 vChipUv;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvPart = aPart;\nvChipUv = uv;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vPart;\nvarying vec2 vChipUv;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          float mask = 0.0;
          if (vPart < 0.5) {
            // Edge spots: 6 cream blocks around the rim.
            float f = fract(vChipUv.x * 6.0);
            mask = smoothstep(0.0, 0.03, f) * (1.0 - smoothstep(0.3, 0.33, f));
          } else {
            vec2 p = vChipUv - 0.5;
            float r = length(p) * 2.0;
            float a = atan(p.y, p.x) / 6.2831853 + 0.5;
            float dash = step(fract(a * 6.0), 0.32) * smoothstep(0.8, 0.82, r);
            float ring = smoothstep(0.58, 0.6, r) * (1.0 - smoothstep(0.66, 0.68, r));
            mask = max(dash, ring * 0.85);
            diffuseColor.rgb *= mix(1.0, 1.08, step(r, 0.58));
          }
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.89, 0.8), mask);
        }`,
      );
  };
  return m;
}

/** Deterministic little wobble so piles look hand-stacked. */
const jitter = (i: number) => {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x) - 0.5;
};

interface PileSpec {
  origin: THREE.Vector3;
  tangent: THREE.Vector3;
  normal: THREE.Vector3;
}

/**
 * Lay out one pile: a column per chip value (taller values split into more columns of ≤ COLUMN),
 * columns side by side along `tangent`, extra rows towards the table centre. `grow` "centre" spreads
 * columns both ways (bets, pot); "out" grows only along +tangent, so a player's stack spreads away
 * from their cards instead of into them.
 */
function layoutPile(
  amount: number,
  spec: PileSpec,
  out: { pos: THREE.Vector3; denom: number; seed: number }[],
  seed: number,
  pot = false,
  grow: "centre" | "out" = "centre",
  columns = pot ? 6 : 4,
) {
  const chips = chipBreakdown(amount, pot ? 8 : 6, pot ? 60 : 40);
  // Group by denomination: each denomination gets its own column(s).
  const cols: number[][] = [];
  let last = -1;
  for (const d of chips) {
    if (d !== last || cols[cols.length - 1].length >= COLUMN) cols.push([]);
    cols[cols.length - 1].push(d);
    last = d;
  }
  const perRow = columns;
  const gap = CHIP.r * 2.08;
  cols.forEach((col, ci) => {
    const row = Math.floor(ci / perRow);
    const inRow = Math.min(perRow, cols.length - row * perRow);
    const x = grow === "out" ? ci % perRow : (ci % perRow) - (inRow - 1) / 2;
    col.forEach((d, k) => {
      const s = seed + ci * 31 + k;
      const pos = spec.origin
        .clone()
        .addScaledVector(spec.tangent, x * gap + jitter(s) * 0.003)
        .addScaledVector(spec.normal, -row * gap * 0.92 + jitter(s + 7) * 0.003);
      pos.y = k * CHIP.h;
      out.push({ pos, denom: d, seed: s });
    });
  });
}

interface Props {
  spots: SeatSpot[];
}

interface Flight {
  mover: Mover;
  denom: number;
  endAt: number;
}

export function Chips({ spots }: Props) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const geometry = useMemo(chipGeometry, []);
  const material = useMemo(chipMaterial, []);
  const state = useMemo(
    () => ({
      shown: new Map<string, number>(),
      pending: [] as { at: number; key: string; amount: number }[],
      flights: Array.from({ length: FLIERS }, () => ({ mover: new Mover(), denom: 0, endAt: 0 }) as Flight),
      nextFlight: 0,
      dirty: true,
      wasFlying: false,
      piles: [] as { pos: THREE.Vector3; denom: number; seed: number }[],
    }),
    [],
  );
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(1, 1, 1), e: new THREE.Euler() }), []);

  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  useEffect(() => {
    const potSpec: PileSpec = { origin: POT_SPOT, tangent: new THREE.Vector3(1, 0, 0), normal: new THREE.Vector3(0, 0, 1) };
    const where = (key: string) => {
      if (key === "pot") return POT_SPOT;
      const spot = spots[Number(key.slice(1))];
      return key[0] === "s" ? spot.stack : spot.bet;
    };
    const targetOf = (st: Stage) => {
      const m = new Map<string, number>();
      for (const s of st.seats) {
        if (!spots[s.seat] || !s.memberId) continue;
        m.set(`s${s.seat}`, s.stack);
        m.set(`b${s.seat}`, s.bet);
      }
      m.set("pot", st.pot);
      return m;
    };
    const fly = (from: string, to: string, amount: number, now: number, delay: number) => {
      const chips = chipBreakdown(amount, 3, 6).slice(0, 6);
      const a = where(from);
      const b = where(to);
      chips.forEach((d, i) => {
        const f = state.flights[state.nextFlight++ % FLIERS];
        const off = new THREE.Vector3(jitter(i * 3) * 0.03, 0, jitter(i * 5) * 0.03);
        f.mover.snap(a.clone().add(off).setY(0.02 + i * CHIP.h), tmp.q.identity(), 1);
        const d0 = delay + i * 0.035;
        f.mover.moveTo(b.clone().add(off).setY(0.01 + i * CHIP.h), tmp.q.identity(), 1, now, { dur: 0.34, arc: 0.12, delay: d0, overshoot: 0.6 });
        f.denom = d;
        f.endAt = now + d0 + 0.34;
      });
      return delay + chips.length * 0.035 + 0.34;
    };

    const apply = (st: Stage, prev: Stage | null) => {
      const now = performance.now() / 1000;
      const next = targetOf(st);
      if (prev) {
        const potUp = st.pot > prev.pot;
        const potDown = st.pot < prev.pot;
        let gatherDelay = 0;
        // The pot grows bet by bet as each bet's chips land, never jumping to the total early.
        let potSoFar = prev.pot;
        for (const s of st.seats) {
          const p = prev.seats[s.seat];
          if (!spots[s.seat] || !s.memberId || p.memberId !== s.memberId) continue;
          const dBet = s.bet - p.bet;
          const dStack = s.stack - p.stack;
          if (dBet > 0 && dStack < 0) {
            const land = fly(`s${s.seat}`, `b${s.seat}`, dBet, now, 0);
            state.pending.push({ at: now + land, key: `b${s.seat}`, amount: s.bet });
            next.delete(`b${s.seat}`);
          } else if (dBet < 0 && potUp) {
            const land = fly(`b${s.seat}`, "pot", -dBet, now, gatherDelay);
            gatherDelay += 0.05;
            potSoFar = Math.min(st.pot, potSoFar - dBet);
            state.pending.push({ at: now + land, key: "pot", amount: potSoFar });
            next.delete("pot");
          } else if (dBet < 0 && dStack > 0) {
            const land = fly(`b${s.seat}`, `s${s.seat}`, -dBet, now, 0);
            state.pending.push({ at: now + land, key: `s${s.seat}`, amount: s.stack });
            next.delete(`s${s.seat}`);
          } else if (dStack > 0 && potDown) {
            const land = fly("pot", `s${s.seat}`, dStack, now, 0.05);
            state.pending.push({ at: now + land, key: `s${s.seat}`, amount: s.stack });
            next.delete(`s${s.seat}`);
          }
        }
      }
      for (const [k, v] of next) state.shown.set(k, v);
      for (const k of [...state.shown.keys()]) if (!targetOf(st).has(k)) state.shown.delete(k);
      state.dirty = true;
    };
    state.shown.clear();
    apply(useStage.getState(), null);
    return useStage.subscribe((st, prev) => {
      if (st.seats !== prev.seats || st.pot !== prev.pot) apply(st, prev);
    });
  }, [spots, state, tmp]);

  // Side pots appear or change: re-lay the pot piles.
  useEffect(() => {
    let last = JSON.stringify(viewPots());
    return useApp.subscribe(() => {
      const now = JSON.stringify(viewPots());
      if (now !== last) {
        last = now;
        state.dirty = true;
      }
    });
  }, [spots, state, tmp]);

  useFrame(() => {
    const now = performance.now() / 1000;
    if (state.pending.length) {
      const due = state.pending.filter((p) => p.at <= now);
      if (due.length) {
        // In order of landing; a later bet's pot total never goes below an earlier one's.
      for (const p of due.sort((a, b) => a.at - b.at)) state.shown.set(p.key, p.key === "pot" ? Math.max(p.amount, state.shown.get("pot") ?? 0) : p.amount);
        state.pending = state.pending.filter((p) => p.at > now);
        state.dirty = true;
      }
    }
    const flying = state.flights.some((f) => f.endAt > now);
    if (!state.dirty && !flying && !state.wasFlying) return;
    state.wasFlying = flying;
    if (state.dirty) {
      state.dirty = false;
      state.piles = [];
      let seed = 0;
      for (const [key, amount] of state.shown) {
        seed += 101;
        if (amount <= 0) continue;
        if (key === "pot") {
          const piles = splitPot(amount, viewPots());
          piles.forEach((a, i) =>
            layoutPile(a, { origin: potPileSpot(i, piles.length), tangent: new THREE.Vector3(1, 0, 0), normal: new THREE.Vector3(0, 0, 1) }, state.piles, seed + i * 17, true, "centre", potPileColumns(piles.length)),
          );
          continue;
        }
        const spot = spots[Number(key.slice(1))];
        if (!spot) continue;
        const isStack = key[0] === "s";
        layoutPile(amount, { origin: isStack ? spot.stack : spot.bet, tangent: spot.tangent, normal: spot.normal }, state.piles, seed, false, isStack ? "out" : "centre");
      }
    }
    const im = mesh.current;
    let n = 0;
    for (const c of state.piles) {
      if (n >= PILE_CAP) break;
      tmp.q.setFromEuler(tmp.e.set(0, jitter(c.seed) * 3, 0));
      tmp.m.compose(c.pos, tmp.q, tmp.s.set(1, 1, 1));
      im.setMatrixAt(n, tmp.m);
      im.setColorAt(n, COLORS[c.denom]);
      n++;
    }
    for (const f of state.flights) {
      if (f.endAt <= now) continue;
      f.mover.update(now);
      tmp.m.compose(f.mover.pos, f.mover.quat, tmp.s.set(1, 1, 1));
      im.setMatrixAt(n, tmp.m);
      im.setColorAt(n, COLORS[f.denom]);
      n++;
    }
    im.count = n;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[geometry, material, PILE_CAP + FLIERS]} castShadow receiveShadow frustumCulled={false}>
      <instancedBufferAttribute attach="instanceColor" args={[new Float32Array((PILE_CAP + FLIERS) * 3), 3]} />
    </instancedMesh>
  );
}
