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
import { BET_COLUMNS, CHIP, CHIP_GAP, POT_SPOT, potPileColumns, potPileSpot, type SeatSpot } from "../../layout/layout";
import { Mover } from "../../anim/motion";
import { windup } from "../../anim/dramaMotion";
import { crackSpread, drainLeft } from "../../anim/showdownMotion";
import { ACTION_MOTION, CASCADE, cascadeCount } from "../../shared/actionTiming";
import { T } from "@poker/protocol";
import { CHIP_COLORS, CHIP_TRIM, FONT } from "../theme";
import { chipGeometry, chipLabel, chipShadowGeometry } from "./chipFeel";

const PILE_CAP = 1400;
const FLIERS = 72;
/** Chips in a column before the next one starts, and the most columns a pile may have (taller columns instead, beyond that). */
const COLUMN = 10;
const MAX_COLUMNS = 8;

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
      let size = 88;
      g.font = `700 ${size}px ${FONT.display}`;
      const w = g.measureText(label).width;
      if (w > CELL * 0.82) size *= (CELL * 0.82) / w; // "500" fits inside the round inlay
      g.font = `700 ${size}px ${FONT.display}`;
      g.fillText(label, i * CELL + CELL / 2, CELL / 2 + size * 0.06);
    });
    tex.needsUpdate = true;
  };
  paint();
  document.fonts?.load(`700 88px "${FONT.displayFamily}"`).then(paint, () => {});
  return tex;
}

const linear = (hexes: string[]) => hexes.map((h) => new THREE.Color(h));

function chipMaterial() {
  const atlas = valueAtlas();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0 });
  m.userData.atlas = atlas;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uAtlas = { value: atlas };
    sh.uniforms.uBody = { value: linear(CHIP_COLORS) };
    sh.uniforms.uSpot = { value: linear(CHIP_TRIM.map((t) => t.spot)) };
    sh.uniforms.uInlay = { value: CHIP_TRIM.map((t) => new THREE.Color(t.inlay).multiplyScalar(t.deep)) };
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
          // A touch more colour than the paint: the warm lamp and AgX wash small chips out.
          vec3 body = max(mix(vec3(dot(uBody[d], vec3(0.2126, 0.7152, 0.0722))), uBody[d], 1.35), 0.0);
          vec3 col = body;
          if (vPart < 0.5) {
            // 8 inserts moulded through the edge, each with a thin body-coloured stripe down the middle.
            float f = abs(fract(vChipUv.x * 8.0) - 0.5);
            float w = fwidth(vChipUv.x) * 8.0;
            float spot = 1.0 - smoothstep(0.16 - w, 0.16 + w, f);
            float stripe = (1.0 - smoothstep(0.035, 0.035 + w, f)) * (1.0 - smoothstep(0.1, 0.3, w));
            col = mix(col, uSpot[d], spot * (1.0 - stripe));
            // A dark line where two chips meet, so a stack can be counted.
            col *= 0.55 + 0.45 * smoothstep(0.0, 0.2, vChipUv.y) * (1.0 - smoothstep(0.86, 1.0, vChipUv.y));
          } else {
            vec2 p = vChipUv - 0.5;
            float r = length(p) * 2.0; // 0 at the centre, 1 at the chip's rim
            float aa = max(fwidth(r), 0.004);
            // The inserts carry on over the face's rim (the half turn lines them up with the band's).
            float a = atan(p.y, p.x) / 6.2831853 + 0.5;
            float f = abs(fract(a * 8.0) - 0.5);
            float w = aa * 8.0 / (6.2831853 * max(r, 0.3));
            col = mix(col, uSpot[d], (1.0 - smoothstep(0.16 - w, 0.16 + w, f)) * smoothstep(0.76 - aa, 0.76 + aa, r));
            // A pressed groove, a bright ring, then the deep-coloured inlay with the value.
            float groove = smoothstep(0.7 - aa, 0.7, r) * (1.0 - smoothstep(0.76, 0.76 + aa, r));
            col = mix(col, body * 0.45, groove);
            float ring = smoothstep(0.65 - aa, 0.65 + aa, r) * (1.0 - smoothstep(0.7 - aa, 0.7 + aa, r));
            col = mix(col, uSpot[d], ring);
            chipInlay = 1.0 - smoothstep(0.65 - aa, 0.65 + aa, r);
            vec2 cell = clamp(p / 0.65 + 0.5, 0.0, 1.0);
            float text = texture2D(uAtlas, vec2((float(d) + cell.x) / 7.0, cell.y)).r * chipInlay;
            col = mix(col, uInlay[d] * (1.15 - 0.3 * r), chipInlay);
            col = mix(col, uValue[d], smoothstep(0.25, 0.7, text));
          }
          diffuseColor.rgb *= col;
        }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.5, chipInlay);",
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
  /** The top chip of its column: laid nearly straight, so its value reads. */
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
    (material.userData.atlas as THREE.Texture).dispose();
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
