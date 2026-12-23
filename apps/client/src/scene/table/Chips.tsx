// Every chip in one InstancedMesh (stacks, bets, the pot and chips in flight): one draw call.
// Bevelled clay chips (chipFeel.ts); the shader paints the edge spots, the inlay and the value (from one
// small label atlas) per instance from its chip value (`aDenom`), in the CHIP_COLORS / CHIP_TRIM colours.
// Piles at rest are built by chipBreakdown (shared/chips.ts), so they always add up to their label
// exactly (plan 2.4). Chips in flight are only a gesture: a handful, whatever the amount.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useApp } from "../../state/store";
import { useStage, type Stage } from "../../state/stage";
import { CHIP_VALUES, chipBreakdown, splitPot } from "../../shared/chips";
import { CHIP, POT_SPOT, potPileColumns, potPileSpot, type SeatSpot } from "../../layout/layout";
import { Mover } from "../../anim/motion";
import { windup } from "../../anim/dramaMotion";
import { crackSpread, drainLeft } from "../../anim/showdownMotion";
import { ACTION_MOTION, CASCADE, cascadeCount } from "../../shared/actionTiming";
import { T } from "@poker/protocol";
import { CHIP_COLORS, CHIP_TRIM, FONT } from "../theme";
import { chipGeometry, chipLabel, chipShadowGeometry } from "./chipFeel";

const PILE_CAP = 1400;
const FLIERS = 72;
const COLUMN = 12;

/** The pot's piles: main pot first, then side pots, from the server's pot list. */
const viewPots = () => useApp.getState().view?.hand?.pot.pots ?? [];

const N = PILE_CAP + FLIERS;
const CELL = 128;

/** The chip geometry, plus the per-instance chip value (index into CHIP_VALUES) the shader reads. */
function chipMesh() {
  const g = chipGeometry();
  const denom = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  denom.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("aDenom", denom);
  return g;
}

/** One row of value labels, white on black (read as a mask), one CELL square per chip value. */
function valueAtlas() {
  const c = document.createElement("canvas");
  c.width = CELL * CHIP_VALUES.length;
  c.height = CELL;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  const paint = () => {
    const g = c.getContext("2d")!;
    g.fillStyle = "black"; // a mask, not a colour
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "white";
    g.textAlign = "center";
    g.textBaseline = "middle";
    CHIP_VALUES.forEach((v, i) => {
      const label = chipLabel(v);
      let size = 74;
      g.font = `700 ${size}px ${FONT.display}`;
      const w = g.measureText(label).width;
      if (w > CELL * 0.74) size *= (CELL * 0.74) / w; // "500" fits inside the round inlay
      g.font = `700 ${size}px ${FONT.display}`;
      g.fillText(label, i * CELL + CELL / 2, CELL / 2 + size * 0.06);
    });
    tex.needsUpdate = true;
  };
  paint();
  document.fonts?.load(`700 74px "${FONT.displayFamily}"`).then(paint, () => {});
  return tex;
}

const linear = (hexes: string[]) => hexes.map((h) => new THREE.Color(h));

function chipMaterial() {
  const atlas = valueAtlas();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 });
  m.userData.atlas = atlas;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uAtlas = { value: atlas };
    sh.uniforms.uBody = { value: linear(CHIP_COLORS) };
    sh.uniforms.uSpot = { value: linear(CHIP_TRIM.map((t) => t.spot)) };
    sh.uniforms.uInlay = { value: linear(CHIP_TRIM.map((t) => t.inlay)) };
    sh.uniforms.uValue = { value: linear(CHIP_TRIM.map((t) => t.value)) };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aPart;\nattribute float aDenom;\nvarying float vPart;\nvarying float vDenom;\nvarying vec2 vChipUv;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvPart = aPart;\nvDenom = aDenom;\nvChipUv = uv;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying float vPart;
        varying float vDenom;
        varying vec2 vChipUv;
        uniform sampler2D uAtlas;
        uniform vec3 uBody[7];
        uniform vec3 uSpot[7];
        uniform vec3 uInlay[7];
        uniform vec3 uValue[7];`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float chipInlay = 0.0;
        {
          int d = int(vDenom + 0.5);
          vec3 col = uBody[d];
          if (vPart < 0.5) {
            // 6 edge spots round the band and over the bevel.
            float f = fract(vChipUv.x * 6.0);
            float spot = smoothstep(0.0, 0.02, f) * (1.0 - smoothstep(0.28, 0.3, f));
            col = mix(col, uSpot[d], spot);
            // Clay grain: a faint ribbing round the edge.
            col *= 0.96 + 0.04 * sin(vChipUv.x * 6.2831853 * 90.0);
          } else {
            vec2 p = vChipUv - 0.5;
            float r = length(p) * 2.0; // 0 at the centre, 1 at the chip's rim
            float a = atan(p.y, p.x) / 6.2831853 + 0.5;
            // The edge spots carry on over the face's rim (+0.5 lines them up with the band's).
            float f = fract(a * 6.0 + 0.5);
            float dash = smoothstep(0.0, 0.02, f) * (1.0 - smoothstep(0.28, 0.3, f)) * smoothstep(0.78, 0.8, r);
            col = mix(col, uSpot[d], dash);
            // Inlay: a disc with a thin ring, the value in the middle.
            float ring = smoothstep(0.585, 0.6, r) * (1.0 - smoothstep(0.65, 0.665, r));
            col = mix(col, uSpot[d], ring * 0.9);
            chipInlay = 1.0 - smoothstep(0.56, 0.575, r);
            vec2 cell = clamp(p / 0.56 + 0.5, 0.0, 1.0);
            float text = texture2D(uAtlas, vec2((float(d) + cell.x) / 7.0, cell.y)).r * chipInlay;
            col = mix(col, uInlay[d], chipInlay);
            col = mix(col, uValue[d], text);
          }
          diffuseColor.rgb *= col;
        }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.38, chipInlay);",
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

/**
 * The pot being paid out (J.5): one pile per winner (`left` of it still in the pot), plus `rest` (the
 * pots not awarded yet). A split cracks the piles apart over `crackDur` from `start`; each pile then
 * pours to its winner from `pourAt` (null until the award lands), draining as its `n` chips leave.
 */
interface Payout {
  id: number;
  start: number;
  crackDur: number;
  piles: { seat: number; amount: number; n: number; pourAt: number | null; left: number }[];
  rest: number;
  /** Where the winners' piles were laid (indices into `piles`) and their offset from the pot's centre. */
  ranges: { from: number; to: number; off: THREE.Vector3 }[];
}

const bigBlind = () => useApp.getState().view?.settings.bigBlind ?? 1;

export function Chips({ spots }: Props) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const geometry = useMemo(chipMesh, []);
  const material = useMemo(chipMaterial, []);
  // Shadow stand-in: shares the chips' instance matrices, draws nothing on screen, casts their shadows.
  const shadow = useRef<THREE.InstancedMesh>(null!);
  const shadowGeo = useMemo(chipShadowGeometry, []);
  const shadowMat = useMemo(() => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), []);
  const state = useMemo(
    () => ({
      shown: new Map<string, number>(),
      pending: [] as { at: number; key: string; amount: number }[],
      flights: Array.from({ length: FLIERS }, () => ({ mover: new Mover(), denom: 0, endAt: 0 }) as Flight),
      nextFlight: 0,
      dirty: true,
      wasFlying: false,
      piles: [] as { pos: THREE.Vector3; denom: number; seed: number }[],
      /** Which piles are each seat's stack (indices into `piles`), for the all-in wind-up. */
      stackRange: new Map<number, [number, number]>(),
      /** An all-in's stack coiling up before the shove (J.3), seconds on the performance clock. */
      windup: null as { seat: number; start: number; dur: number } | null,
      payout: null as Payout | null,
    }),
    [],
  );
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(1, 1, 1), e: new THREE.Euler(), v: new THREE.Vector3() }), []);

  useEffect(() => () => {
    geometry.dispose();
    shadowGeo.dispose();
    shadowMat.dispose();
    (material.userData.atlas as THREE.Texture).dispose();
    material.dispose();
  }, [geometry, material, shadowGeo, shadowMat]);

  useEffect(() => {
    shadow.current.instanceMatrix = mesh.current.instanceMatrix;
  }, []);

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
    // How each kind of chip move looks (J.2). Every one touches down at ACTION_MOTION's `land`, when
    // the director plays its sound: a toss tumbles each chip once and lets it wobble flat; a slam
    // lifts the chips high as one stack and drops them hard.
    const STYLE = {
      post: { m: ACTION_MOTION.post, stagger: 0.02, tumble: 0, wobble: 0.08, shape: 0.75, overshoot: 0.4 },
      toss: { m: ACTION_MOTION.toss, stagger: 0.03, tumble: 1, wobble: 0.16, shape: 0.75, overshoot: 0.6 },
      slam: { m: ACTION_MOTION.slam, stagger: 0.008, tumble: 0, wobble: 0.12, shape: 1.8, overshoot: 0.2 },
      sweep: { m: ACTION_MOTION.sweep, stagger: 0.03, tumble: 0, wobble: 0.1, shape: 0.75, overshoot: 0.6 },
      // The pot pouring to a winner (J.5): a long stream off the top of the pile, each chip half-tumbling.
      cascade: { m: ACTION_MOTION.cascade, stagger: CASCADE.stagger, tumble: 0.5, wobble: 0.14, shape: 0.9, overshoot: 0.5 },
    };
    const fly = (from: string | THREE.Vector3, to: string, amount: number, now: number, delay: number, kind: keyof typeof STYLE, count = 0) => {
      const st = STYLE[kind];
      const chips = count ? chipBreakdown(amount, count, count).slice(0, count) : chipBreakdown(amount, 3, 6).slice(0, 6);
      const a = typeof from === "string" ? where(from) : from;
      const b = where(to);
      // A cascade leaves from the top of the pile down; other moves lift the chips as one little stack.
      const top = (i: number) => (kind === "cascade" ? chips.length - 1 - i : i);
      chips.forEach((d, i) => {
        const f = state.flights[state.nextFlight++ % FLIERS];
        const off = new THREE.Vector3(jitter(i * 3) * 0.03, 0, jitter(i * 5) * 0.03);
        f.mover.snap(a.clone().add(off).setY(0.02 + top(i) * CHIP.h), tmp.q.setFromEuler(tmp.e.set(0, jitter(i * 7) * 3, 0)), 1);
        const d0 = delay + i * st.stagger;
        f.mover.moveTo(b.clone().add(off).setY(0.01 + i * CHIP.h), tmp.q.setFromEuler(tmp.e.set(0, jitter(i * 11) * 3, 0)), 1, now, {
          dur: st.m.dur,
          arc: st.m.arc,
          land: st.m.land,
          delay: d0,
          overshoot: st.overshoot,
          shape: st.shape,
          tumble: st.tumble * (i % 2 ? -1 : 1),
          wobble: st.wobble * (1 + jitter(i * 13) * 0.6),
          tumbleRadius: CHIP.r,
        });
        f.denom = d;
        f.endAt = now + d0 + st.m.dur;
      });
      return delay + (chips.length - 1) * st.stagger + st.m.dur;
    };

    // The award (J.5): each winner's pile (cracked apart already for a split) pours to their stack.
    const pour = (st: Stage, pours: { seat: number; amount: number }[], now: number) => {
      let p = state.payout;
      const cracked = !!p && pours.every((w) => p!.piles.some((x) => x.seat === w.seat && x.pourAt === null));
      if (!cracked) {
        p = { id: -1, start: now, crackDur: 0, piles: [], rest: st.pot, ranges: [] };
        p.piles = pours.map((w) => ({ seat: w.seat, amount: w.amount, n: 0, pourAt: null, left: 1 }));
        state.payout = p;
      }
      const count = p!.piles.length + (p!.rest > 0 ? 1 : 0);
      for (const w of pours) {
        const i = p!.piles.findIndex((x) => x.seat === w.seat);
        const pile = p!.piles[i];
        pile.n = cascadeCount(w.amount, bigBlind());
        pile.pourAt = now;
        const land = fly(potPileSpot(i, count), `s${w.seat}`, w.amount, now, 0, "cascade", pile.n);
        state.pending.push({ at: now + land, key: `s${w.seat}`, amount: st.seats[w.seat].stack });
      }
      state.dirty = true;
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
        const pours: { seat: number; amount: number }[] = [];
        for (const s of st.seats) {
          const p = prev.seats[s.seat];
          if (!spots[s.seat] || !s.memberId || p.memberId !== s.memberId) continue;
          const dBet = s.bet - p.bet;
          const dStack = s.stack - p.stack;
          if (dBet > 0 && dStack < 0) {
            const kind = s.action?.kind;
            const style = kind === "post" || !kind ? "post" : kind === "raise" || kind === "allin" ? "slam" : "toss";
            const land = fly(`s${s.seat}`, `b${s.seat}`, dBet, now, 0, style);
            state.pending.push({ at: now + land, key: `b${s.seat}`, amount: s.bet });
            next.delete(`b${s.seat}`);
          } else if (dBet < 0 && potUp) {
            const land = fly(`b${s.seat}`, "pot", -dBet, now, gatherDelay, "sweep");
            gatherDelay += 0.05;
            potSoFar = Math.min(st.pot, potSoFar - dBet);
            state.pending.push({ at: now + land, key: "pot", amount: potSoFar });
            next.delete("pot");
          } else if (dBet < 0 && dStack > 0) {
            const land = fly(`b${s.seat}`, `s${s.seat}`, -dBet, now, 0, "sweep");
            state.pending.push({ at: now + land, key: `s${s.seat}`, amount: s.stack });
            next.delete(`s${s.seat}`);
          } else if (dStack > 0 && potDown) {
            pours.push({ seat: s.seat, amount: dStack });
            next.delete(`s${s.seat}`);
          }
        }
        if (pours.length) pour(st, pours, now);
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

  // An all-in's wind-up (the director's focus step): the shover's stack coils up and trembles.
  useEffect(
    () =>
      useStage.subscribe((st, prev) => {
        const f = st.focus;
        if (f === prev.focus || !f || f.seat === null || f.windupMs <= 0) return;
        state.windup = { seat: f.seat, start: performance.now() / 1000, dur: f.windupMs / 1000 };
      }),
    [state],
  );

  // A split pot cracks (the director's crack step): lay one pile per winner and spring them apart.
  useEffect(
    () =>
      useStage.subscribe((st, prev) => {
        const c = st.crack;
        if (c === prev.crack || !c) return;
        const sum = c.amounts.reduce((a, b) => a + b, 0);
        state.payout = {
          id: c.id,
          start: performance.now() / 1000,
          crackDur: T.splitCrack / 1000,
          piles: c.seats.map((seat, i) => ({ seat, amount: c.amounts[i], n: 0, pourAt: null, left: 1 })),
          rest: Math.max(0, st.pot - sum),
          ranges: [],
        };
        state.dirty = true;
      }),
    [state],
  );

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
    // The payout: piles drain in steps as their chips pour out; it ends when the last chip has left
    // (or, after a crack, if no award ever came).
    const pay = state.payout;
    let cracking: { spread: number; hop: number } | null = null;
    if (pay) {
      let done = true;
      for (const pl of pay.piles) {
        const left = pl.pourAt === null ? 1 : drainLeft(now - pl.pourAt, pl.n, CASCADE.stagger);
        if (left !== pl.left) {
          pl.left = left;
          state.dirty = true;
        }
        if (left > 0) done = false;
      }
      if (done || now - pay.start > 4) {
        state.payout = null;
        state.dirty = true;
      } else if (pay.crackDur > 0 && now - pay.start < pay.crackDur + 0.05) {
        cracking = crackSpread((now - pay.start) / pay.crackDur);
      }
    }
    const flying = state.flights.some((f) => f.endAt > now);
    let coil = 0;
    let shake = 0;
    let coiled: [number, number] | undefined;
    if (state.windup) {
      const t = (now - state.windup.start) / state.windup.dur;
      if (t >= 1) {
        state.windup = null;
        state.dirty = true; // one more frame to set the stack back down
      } else if (t >= 0) {
        ({ lift: coil, shake } = windup(t));
        coiled = state.stackRange.get(state.windup.seat);
      }
    }
    if (!state.dirty && !flying && !state.wasFlying && !coiled && !cracking) return;
    state.wasFlying = flying;
    if (state.dirty) {
      state.dirty = false;
      state.piles = [];
      state.stackRange.clear();
      let seed = 0;
      for (const [key, amount] of state.shown) {
        seed += 101;
        if (key === "pot" && state.payout) {
          // Paying out: each winner's pile (what is left of it), then the pots still to come.
          const p = state.payout;
          const amounts = [...p.piles.map((x) => Math.round(x.amount * x.left)), ...(p.rest > 0 ? [p.rest] : [])];
          p.ranges = [];
          amounts.forEach((a, i) => {
            const origin = potPileSpot(i, amounts.length);
            const from = state.piles.length;
            layoutPile(a, { origin, tangent: new THREE.Vector3(1, 0, 0), normal: new THREE.Vector3(0, 0, 1) }, state.piles, seed + i * 17, true, "centre", potPileColumns(amounts.length));
            if (i < p.piles.length) p.ranges.push({ from, to: state.piles.length, off: origin.sub(POT_SPOT) });
          });
          continue;
        }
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
        const from = state.piles.length;
        layoutPile(amount, { origin: isStack ? spot.stack : spot.bet, tangent: spot.tangent, normal: spot.normal }, state.piles, seed, false, isStack ? "out" : "centre");
        if (isStack) state.stackRange.set(Number(key.slice(1)), [from, state.piles.length]);
      }
    }
    // Re-laid this frame: the stack's piles may sit at new indices.
    if (coiled && state.windup) coiled = state.stackRange.get(state.windup.seat);
    const im = mesh.current;
    const denoms = geometry.attributes.aDenom as THREE.InstancedBufferAttribute;
    let n = 0;
    for (let i = 0; i < state.piles.length; i++) {
      const c = state.piles[i];
      if (n >= PILE_CAP) break;
      tmp.q.setFromEuler(tmp.e.set(0, jitter(c.seed) * 3, 0));
      let pos = c.pos;
      if (cracking && state.payout) {
        // Cracking: the winners' piles start together in the middle and spring out to their spots.
        const r = state.payout.ranges.find((x) => i >= x.from && i < x.to);
        if (r) {
          pos = tmp.v.copy(c.pos).addScaledVector(r.off, cracking.spread - 1);
          pos.y += cracking.hop * (0.012 + (c.pos.y / CHIP.h) * 0.0008);
        }
      }
      if (coiled && i >= coiled[0] && i < coiled[1]) {
        // Coiled: the stack lifts and its chips spread apart a touch, trembling side to side.
        const layer = c.pos.y / CHIP.h;
        pos = tmp.v.copy(c.pos);
        pos.y += coil * (0.01 + layer * 0.0022);
        pos.x += shake * 0.0022 * (1 + layer * 0.15);
        pos.z += shake * 0.0012 * jitter(c.seed + 3);
      }
      tmp.m.compose(pos, tmp.q, tmp.s.set(1, 1, 1));
      im.setMatrixAt(n, tmp.m);
      denoms.setX(n, c.denom);
      n++;
    }
    for (const f of state.flights) {
      if (f.endAt <= now) continue;
      f.mover.update(now);
      tmp.m.compose(f.mover.pos, f.mover.quat, tmp.s.set(1, 1, 1));
      im.setMatrixAt(n, tmp.m);
      denoms.setX(n, f.denom);
      n++;
    }
    im.count = n;
    shadow.current.count = n;
    im.instanceMatrix.needsUpdate = true;
    denoms.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={mesh} args={[geometry, material, N]} receiveShadow frustumCulled={false} />
      <instancedMesh ref={shadow} args={[shadowGeo, shadowMat, N]} castShadow frustumCulled={false} />
    </>
  );
}
