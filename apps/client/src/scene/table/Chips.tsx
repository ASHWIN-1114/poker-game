// Every chip in one InstancedMesh (stacks, bets, the pot and chips in flight): one draw call.
// Bevelled clay chips (chipFeel.ts); the shader moulds the edge spots, the relief and the foil stamp per
// instance from its chip value (`aDenom`), in the CHIP_COLORS / CHIP_TRIM colours. The colour is the value.
// Piles at rest are built by chipBreakdown (shared/chips.ts), so they always add up to their label
// exactly (plan 2.4). Chips in flight are only a gesture: a handful, whatever the amount.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useApp } from "../../state/store";
import { useStage, type Stage } from "../../state/stage";
import { CHIP_VALUES, chipBreakdown, splitPot } from "../../shared/chips";
import { BET_COLUMNS, CHIP, CHIP_GAP, POT_SPOT, potPileColumns, potPileSpot, type SeatSpot } from "../../layout/layout";
import { Mover } from "../../anim/motion";
import { windup } from "../../anim/dramaMotion";
import { crackSpread, drainLeft } from "../../anim/showdownMotion";
import { ACTION_MOTION, CASCADE, cascadeCount } from "../../shared/actionTiming";
import { T } from "@poker/protocol";
import { CHIP_COLORS, CHIP_TRIM } from "../theme";
import { chipGeometry, chipShadowGeometry } from "./chipFeel";

const PILE_CAP = 1400;
const FLIERS = 72;
/** Chips in a column before the next one starts, and the most columns a pile may have (taller columns instead, beyond that). */
const COLUMN = 10;
const MAX_COLUMNS = 8;

/** The pot's piles: main pot first, then side pots, from the server's pot list. */
const viewPots = () => useApp.getState().view?.hand?.pot.pots ?? [];

const N = PILE_CAP + FLIERS;
/** Pixel size of the stamp mask. */
const STAMP = 128;

/** The chip geometry, plus the per-instance chip value (index into CHIP_VALUES) the shader reads. */
function chipMesh() {
  const g = chipGeometry();
  const denom = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  denom.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("aDenom", denom);
  return g;
}

/** The spade stamped in foil on every chip, white on black (read as a mask). */
function stampMask() {
  const c = document.createElement("canvas");
  c.width = c.height = STAMP;
  const g = c.getContext("2d")!;
  g.fillStyle = "black"; // a mask, not a colour
  g.fillRect(0, 0, STAMP, STAMP);
  g.fillStyle = "white";
  g.scale(STAMP / 100, STAMP / 100);
  g.beginPath();
  g.moveTo(50, 10);
  g.bezierCurveTo(56, 28, 88, 42, 88, 62);
  g.bezierCurveTo(88, 80, 64, 82, 55, 69);
  g.quadraticCurveTo(56, 84, 66, 91);
  g.lineTo(34, 91);
  g.quadraticCurveTo(44, 84, 45, 69);
  g.bezierCurveTo(36, 82, 12, 80, 12, 62);
  g.bezierCurveTo(12, 42, 44, 28, 50, 10);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const linear = (hexes: string[]) => hexes.map((h) => new THREE.Color(h));

/**
 * Moulded clay: the colour goes right through the chip, and the face has real relief (a raised rim, a
 * sunken middle, a raised ring) that catches the lamp through the normal, instead of a printed picture.
 */
function chipMaterial() {
  const stamp = stampMask();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0 });
  m.userData.stamp = stamp;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uStamp = { value: stamp };
    sh.uniforms.uBody = { value: linear(CHIP_COLORS) };
    sh.uniforms.uSpot = { value: linear(CHIP_TRIM.map((t) => t.spot)) };
    sh.uniforms.uFoil = { value: linear(CHIP_TRIM.map((t) => t.foil)) };
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute float aPart;
        attribute float aDenom;
        varying float vPart;
        varying float vDenom;
        varying float vTint;
        varying vec2 vChipUv;
        varying vec3 vChipX;
        varying vec3 vChipZ;`,
      )
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
        vPart = aPart;
        vDenom = aDenom;
        vChipUv = uv;
        // The chip's own x and z axes in view space, to tilt the face's normal by its relief.
        vChipX = normalMatrix * instanceMatrix[0].xyz;
        vChipZ = normalMatrix * instanceMatrix[2].xyz;
        // No two chips are quite the same shade (from the chip's own turn, so it costs no attribute).
        vTint = 0.93 + 0.12 * fract(instanceMatrix[0].x * 7.3);`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying float vPart;
        varying float vDenom;
        varying float vTint;
        varying vec2 vChipUv;
        varying vec3 vChipX;
        varying vec3 vChipZ;
        uniform sampler2D uStamp;
        uniform vec3 uBody[7];
        uniform vec3 uSpot[7];
        uniform vec3 uFoil[7];
        float chipHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float chipNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(chipHash(i), chipHash(i + vec2(1, 0)), f.x), mix(chipHash(i + vec2(0, 1)), chipHash(i + vec2(1, 1)), f.x), f.y);
        }
        /** A smooth hump between a and b, for the slopes of the relief. */
        float chipHump(float a, float b, float r) {
          float t = clamp((r - a) / (b - a), 0.0, 1.0);
          return 4.0 * t * (1.0 - t);
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float chipFoil = 0.0;
        vec2 chipP = vChipUv - 0.5;
        float chipR = length(chipP) * 2.0; // 0 at the centre, 1 at the chip's rim
        {
          int d = int(vDenom + 0.5);
          // Deep, saturated clay: the warm lamp and AgX wash pale colours out.
          vec3 body = max(mix(vec3(dot(uBody[d], vec3(0.2126, 0.7152, 0.0722))), uBody[d], 1.35), 0.0) * 0.72 * vTint;
          vec3 spotCol = uSpot[d] * 0.78 * vTint;
          vec3 col = body;
          if (vPart < 0.5) {
            // 6 inserts moulded right through the edge.
            float f = abs(fract(vChipUv.x * 6.0) - 0.5);
            float w = fwidth(vChipUv.x) * 6.0;
            col = mix(col, spotCol, 1.0 - smoothstep(0.17 - w, 0.17 + w, f));
            // Dark where two chips meet, so a stack can be counted.
            col *= 0.35 + 0.65 * smoothstep(0.0, 0.24, vChipUv.y) * (1.0 - smoothstep(0.88, 1.0, vChipUv.y));
          } else {
            float aa = max(fwidth(chipR), 0.004);
            // The inserts carry on over the raised rim (the half turn lines them up with the band's).
            float a = atan(chipP.y, chipP.x) / 6.2831853 + 0.5;
            float f = abs(fract(a * 6.0) - 0.5);
            float w = aa * 6.0 / (6.2831853 * max(chipR, 0.3));
            col = mix(col, spotCol, (1.0 - smoothstep(0.17 - w, 0.17 + w, f)) * smoothstep(0.7 - aa, 0.7 + aa, chipR));
            // The sunken middle gets less light, least of all at the foot of the rim.
            col *= mix(0.8, 1.0, smoothstep(0.62, 0.74, chipR)) * (1.0 - 0.35 * chipHump(0.56, 0.74, chipR));
            // Foil pressed into the middle: worn, so never quite solid.
            chipFoil = smoothstep(0.3, 0.7, texture2D(uStamp, clamp(chipP / 0.4 + 0.5, 0.0, 1.0)).r) * 0.9;
            col = mix(col, uFoil[d] * 0.62, chipFoil);
          }
          // Clay grain, fading out before it could shimmer.
          vec2 g = vPart < 0.5 ? vec2(vChipUv.x * 90.0, vChipUv.y * 5.0) : chipP * 34.0;
          col *= 1.0 + (chipNoise(g) - 0.5) * 0.22 * (1.0 - smoothstep(0.5, 1.4, max(fwidth(g.x), fwidth(g.y))));
          diffuseColor.rgb *= col;
        }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        // Handling polishes the raised rim; the sunken middle stays matt; foil shines.
        if (vPart > 0.5) roughnessFactor = mix(mix(0.68, 0.42, smoothstep(0.66, 0.8, chipR)), 0.34, chipFoil);`,
      )
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = 0.55 * chipFoil;")
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        if (vPart > 0.5) {
          // Slope of the face: up to the rim, and over a low raised ring round the middle.
          float slope = 0.95 * chipHump(0.6, 0.76, chipR) + 0.5 * (chipHump(0.44, 0.5, chipR) - chipHump(0.5, 0.56, chipR));
          vec2 dir = chipP / max(length(chipP), 1e-4);
          normal = normalize(normal - slope * (dir.x * normalize(vChipX) - dir.y * normalize(vChipZ)));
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

/** Chips in a pile's columns, biggest values first: a column per value, split when it gets too tall. */
function pileColumns(chips: number[]) {
  for (let cap = COLUMN; ; cap += 5) {
    const cols: number[][] = [];
    let last = -1;
    for (const d of chips) {
      if (d !== last || cols[cols.length - 1].length >= cap) cols.push([]);
      cols[cols.length - 1].push(d);
      last = d;
    }
    if (cols.length <= MAX_COLUMNS) return cols;
  }
}

/** Spots for the columns of a bet or pot pile: centred rows along `tangent`, further rows towards −`normal`. */
const rows = (origin: THREE.Vector3, tangent: THREE.Vector3, normal: THREE.Vector3, perRow: number) => (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, n - row * perRow);
    return origin
      .clone()
      .addScaledVector(tangent, ((i % perRow) - (inRow - 1) / 2) * CHIP_GAP)
      .addScaledVector(normal, -row * CHIP_GAP);
  });
const potRows = (origin: THREE.Vector3, perRow: number) => rows(origin, X, Z, perRow);
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);

interface PileChip {
  pos: THREE.Vector3;
  denom: number;
  seed: number;
  /** The top chip of its column: laid nearly straight, so its stamp stands upright. */
  top: boolean;
}

/** Lay out one pile on `spotsFor(columns)`: the tallest columns go furthest from the camera, so none hides another. */
function layoutPile(amount: number, spotsFor: (n: number) => THREE.Vector3[], out: PileChip[], seed: number, pot = false) {
  const cols = pileColumns(chipBreakdown(amount, pot ? 8 : 6, pot ? 60 : 40));
  const at = spotsFor(cols.length).sort((a, b) => (Math.abs(a.z - b.z) > 0.01 ? a.z - b.z : a.x - b.x));
  cols.sort((a, b) => b.length - a.length); // stable: equal heights keep the biggest value first
  cols.forEach((col, ci) =>
    col.forEach((d, k) => {
      const s = seed + ci * 31 + k;
      const pos = at[ci].clone();
      pos.x += jitter(s) * 0.003;
      pos.z += jitter(s + 7) * 0.003;
      pos.y = k * CHIP.h;
      out.push({ pos, denom: d, seed: s, top: k === col.length - 1 });
    }),
  );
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
      piles: [] as PileChip[],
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
    (material.userData.stamp as THREE.Texture).dispose();
    material.dispose();
  }, [geometry, material, shadowGeo, shadowMat]);

  useEffect(() => {
    shadow.current.instanceMatrix = mesh.current.instanceMatrix;
  }, []);

  useEffect(() => {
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
            layoutPile(a, potRows(origin, potPileColumns(amounts.length)), state.piles, seed + i * 17, true);
            if (i < p.piles.length) p.ranges.push({ from, to: state.piles.length, off: origin.sub(POT_SPOT) });
          });
          continue;
        }
        if (amount <= 0) continue;
        if (key === "pot") {
          const piles = splitPot(amount, viewPots());
          piles.forEach((a, i) =>
            layoutPile(a, potRows(potPileSpot(i, piles.length), potPileColumns(piles.length)), state.piles, seed + i * 17, true),
          );
          continue;
        }
        const spot = spots[Number(key.slice(1))];
        if (!spot) continue;
        const isStack = key[0] === "s";
        const from = state.piles.length;
        layoutPile(amount, isStack ? (n) => spot.rack.slice(0, n) : rows(spot.bet, spot.tangent, spot.normal, BET_COLUMNS), state.piles, seed);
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
      tmp.q.setFromEuler(tmp.e.set(0, jitter(c.seed) * (c.top ? 0.5 : 3), 0));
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
