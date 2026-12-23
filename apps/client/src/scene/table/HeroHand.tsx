// Your two cards (plan 2.2), drawn in their own pass after the table (drei <Hud>), so the table, the
// rail and the camera can never cut them off. They pop up from below when dealt, flip face up, glow
// when they make the winning hand, sink a little and go dark on a fold, and drop away when the hand is over. Hover: the pair
// rises, the card under the pointer rises more, turns towards it and catches a sheen; a soft shadow
// behind them drifts and spreads with the lift.
// Sizes and places come from heroLayout() in framing.ts (pixels), so the camera fit keeps seat badges
// out of their way. One instanced mesh of two cards, sharing the table's card atlas and material.
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Hud, PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import { useStage } from "../../state/stage";
import { useUi } from "../../state/ui";
import { cardAtlas, cardCell, BACK_CELL } from "./cardAtlas";
import { addCardAttributes, cardMaterial } from "./Cards";
import { cardGeometry, heroHover, heroLift, heroTilt } from "./cardFeel";
import { heroLayout } from "../../layout/framing";
import { CARD } from "../../layout/layout";
import { PALETTE } from "../theme";

const FOV = 30;
/** A folded pair: how far it sinks (share of card height) and how dark it goes (aGlow, see cardMaterial). */
const FOLD_SINK = 0.35;
const FOLD_DIM = -2;
const DIST = 10;
const DEG = Math.PI / 180;

/** A damped spring on one number. Under-damped, so arrivals overshoot a little and settle. */
class Spring {
  v = 0;
  vel = 0;
  constructor(
    public target = 0,
    public k = 210,
    public c = 17,
  ) {
    this.v = target;
  }
  step(dt: number) {
    const a = this.k * (this.target - this.v) - this.c * this.vel;
    this.vel += a * dt;
    this.v += this.vel * dt;
    return Math.abs(this.target - this.v) > 1e-4 || Math.abs(this.vel) > 1e-4;
  }
  snap(x: number) {
    this.v = this.target = x;
    this.vel = 0;
  }
}

interface CardAnim {
  /** Pixels from the pair's resting centre (y grows downwards, like the screen). */
  x: Spring;
  y: Spring;
  roll: Spring;
  /** 0 = back towards you, 1 = face towards you. */
  flip: Spring;
  /** Hover: extra rise in pixels, turn towards the pointer (radians), sheen strength. */
  lift: Spring;
  tiltX: Spring;
  tiltY: Spring;
  sheen: Spring;
  shown: boolean;
}

export function HeroHand({ mySeat }: { mySeat: number | null }) {
  const [map, setMap] = useState<THREE.Texture | null>(null);
  const fourColor = useUi((s) => s.fourColor);
  useEffect(() => {
    let live = true;
    void cardAtlas(fourColor).then((t) => live && setMap(t));
    return () => {
      live = false;
    };
  }, [fourColor]);
  if (!map || mySeat === null) return null;
  return (
    <Hud renderPriority={2}>
      <PerspectiveCamera makeDefault position={[0, 0, DIST]} fov={FOV} near={1} far={30} />
      <ambientLight intensity={2.1} />
      <directionalLight position={[-2, 3, 6]} intensity={1.4} color={PALETTE.heroLight} />
      <HeroCards map={map} seat={mySeat} />
    </Hud>
  );
}

function HeroCards({ map, seat }: { map: THREE.Texture; seat: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const shadowMesh = useRef<THREE.InstancedMesh>(null!);
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const L = useMemo(() => heroLayout(width, height), [width, height]);
  const geometry = useMemo(() => addCardAttributes(cardGeometry(), 2), []);
  const material = useMemo(() => {
    const m = cardMaterial(map);
    m.roughness = 0.5;
    return m;
  }, [map]);
  const shadow = useMemo(() => {
    const tex = shadowTexture();
    const geo = new THREE.PlaneGeometry(CARD.w * SHADOW_PAD, CARD.h * SHADOW_PAD);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.7 });
    return { tex, geo, mat };
  }, []);
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);
  useEffect(() => () => {
    shadow.tex.dispose();
    shadow.geo.dispose();
    shadow.mat.dispose();
  }, [shadow]);

  const anim = useMemo<CardAnim[]>(
    () =>
      [0, 1].map(() => ({
        x: new Spring(),
        y: new Spring(),
        roll: new Spring(),
        flip: new Spring(),
        lift: new Spring(0, 260, 20),
        tiltX: new Spring(0, 160, 16),
        tiltY: new Spring(0, 160, 16),
        sheen: new Spring(0, 90, 19),
        shown: false,
      })),
    [],
  );
  const glow = useRef({ target: [0, 0], cur: [0, 0] });
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const hovered = useRef(-1);
  const pairLift = useRef(new Spring(0, 260, 20));
  const live = useRef({ L, offscreen: 0 });
  live.current = { L, offscreen: L.cardH * 1.4 + (height - L.cy) };

  // Track the pointer; which card it is over is worked out each frame (the cards move).
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current = { x: e.clientX, y: e.clientY };
    };
    const onOut = (e: PointerEvent) => {
      if (!e.relatedTarget) pointer.current = null;
    };
    window.addEventListener("pointermove", onMove);
    document.addEventListener("pointerout", onOut);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onOut);
    };
  }, []);

  // Follow the stage: which cards are dealt, face up, folded, glowing.
  useEffect(() => {
    const apply = (first: boolean) => {
      const st = useStage.getState();
      const s = st.seats[seat];
      const cells = geometry.attributes.aCell as THREE.InstancedBufferAttribute;
      const sweeps = geometry.attributes.aSweep as THREE.InstancedBufferAttribute;
      const hl = new Set(st.highlight);
      const off = live.current.offscreen;
      const now = performance.now() / 1000;
      for (let k = 0; k < 2; k++) {
        const a = anim[k];
        const side = k === 0 ? -1 : 1;
        const card = s.hole?.[k] ?? null;
        const dealt = s.inHand && s.dealt > k;
        const cell = card ? cardCell(card) : BACK_CELL;
        const wins = !!card && hl.has(card);
        // A glint as the card turns over, and again when it joins the winning hand.
        if (!first && card && (cells.getX(k) !== cell || (wins && glow.current.target[k] <= 0))) sweeps.setX(k, now + 0.25);
        cells.setX(k, cell);
        // Folded: blacked out (the shader dims by 0.4 per unit of negative glow), still readable.
        const dark = s.folded && !s.shown;
        glow.current.target[k] = dark ? FOLD_DIM : card && hl.size ? (wins ? 1 : -1) : 0;
        // From above (overview, Y12) your cards lie face up at your seat with everyone's instead.
        if (dealt && !(st.overview && card) && !(s.folded && s.shown)) {
          if (!a.shown) {
            // Pop up from just below the screen, still face down, then turn over.
            a.y.snap(off);
            a.x.snap(side * live.current.L.spread * 0.4);
            a.roll.snap(-side * 0.5);
            a.flip.snap(0);
            a.shown = true;
          }
          // Folded: the pair sinks part way and tips outwards a touch, then waits there, dark, until the hand is over.
          a.x.target = side * live.current.L.spread * (s.folded ? 1.12 : 1);
          a.y.target = s.folded ? live.current.L.cardH * FOLD_SINK : 0;
          a.roll.target = -side * live.current.L.roll * (s.folded ? 1.8 : 1);
          a.flip.target = card ? 1 : 0;
        } else {
          // Hand over, turned up after a fold, or the view from above: drop out of sight.
          a.y.target = off;
          if (first) {
            a.y.snap(off);
            a.shown = false;
          }
        }
      }
      cells.needsUpdate = true;
      sweeps.needsUpdate = true;
    };
    apply(true);
    return useStage.subscribe((st, prev) => {
      if (st.seats[seat] !== prev.seats[seat] || st.highlight !== prev.highlight || st.overview !== prev.overview) apply(false);
    });
  }, [seat, geometry, anim]);

  const tmp = useMemo(
    () => ({ m: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, "ZYX"), s: new THREE.Vector3(), centres: [{ x: 0, y: 0 }, { x: 0, y: 0 }] }),
    [],
  );
  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30);
    const l = live.current.L;
    const now = performance.now() / 1000;
    material.userData.uTime.value = now;
    // Pixels → world units on the z = 0 plane of the hero camera.
    const k = (2 * DIST * Math.tan((FOV * DEG) / 2)) / height;
    const scale = (l.cardH * k) / CARD.h;
    const t = clock.elapsedTime;
    const glowAttr = geometry.attributes.aGlow as THREE.InstancedBufferAttribute;
    const sheenAttr = geometry.attributes.aSheen as THREE.InstancedBufferAttribute;
    const sweeps = geometry.attributes.aSweep as THREE.InstancedBufferAttribute;

    // Hover: hit-test the cards at rest (not where the lift has moved them, or the pointer near the
    // bottom edge would make a card bob up and down), with the lift added as slack above.
    const ready = anim.every((a) => !a.shown || a.y.target === 0) && anim.some((a) => a.shown && a.y.target === 0);
    for (let i = 0; i < 2; i++) {
      tmp.centres[i].x = l.cx + anim[i].x.target;
      tmp.centres[i].y = l.cy;
    }
    const p = pointer.current;
    const hit = ready && p ? heroHover(p.x, p.y, l, tmp.centres, l.lift) : null;
    if ((hit?.index ?? -1) !== hovered.current) {
      // Entering a card starts a fresh glint across it.
      if (hit && hit.index !== hovered.current) {
        sweeps.setX(hit.index, now);
        sweeps.needsUpdate = true;
      }
      hovered.current = hit?.index ?? -1;
    }
    const share = heroLift(l, hit !== null);
    pairLift.current.target = share.pair;
    for (let n = 0, steps = Math.ceil(dt / (1 / 120)); n < steps; n++) pairLift.current.step(dt / steps);

    for (let i = 0; i < 2; i++) {
      const a = anim[i];
      const on = hit?.index === i;
      const tilt = on ? heroTilt(hit.nx, hit.ny) : { x: 0, y: 0 };
      a.tiltX.target = tilt.x;
      a.tiltY.target = tilt.y;
      a.lift.target = on ? share.card : 0;
      a.sheen.target = on ? 1 : 0;
      // Springs at a fixed small step, so the overshoot is the same at any frame rate.
      for (let n = 0, steps = Math.ceil(dt / (1 / 120)); n < steps; n++) {
        const h = dt / steps;
        a.x.step(h);
        a.y.step(h);
        a.roll.step(h);
        a.flip.step(h);
        a.lift.step(h);
        a.tiltX.step(h);
        a.tiltY.step(h);
        a.sheen.step(h);
      }
      if (a.shown && a.y.target > 0 && a.y.v > live.current.offscreen * 0.95) a.shown = false;
      const side = i === 0 ? -1 : 1;
      const resting = a.y.target === 0;
      const breathe = resting ? Math.sin(t * 1.3 + i) * 1.5 : 0;
      const raise = resting ? pairLift.current.v + a.lift.v : 0;
      const px = l.cx + a.x.v + (hit ? side * 6 : 0);
      const py = l.cy + a.y.v - raise + breathe;
      tmp.p.set((px - width / 2) * k, (height / 2 - py) * k, i * 0.01);
      const flip = Math.min(1, Math.max(0, a.flip.v));
      // Tilted back a touch, like cards held at the table edge; rolled into a fan; turned a little
      // towards the pointer when hovered.
      tmp.e.set(-0.16 + a.tiltX.v, (1 - flip) * Math.PI + a.tiltY.v, a.roll.v);
      tmp.q.setFromEuler(tmp.e);
      const s = a.shown ? scale : 0.0001;
      // A thicker slab than the table cards, so the edge reads at this size (it shows mid-flip).
      tmp.m.compose(tmp.p, tmp.q, tmp.s.set(s, s, s * HERO_THICKNESS));
      mesh.current.setMatrixAt(i, tmp.m);
      // Soft shadow on an imaginary surface behind: it drifts down and spreads as the card rises.
      const up = Math.max(0, raise) / Math.max(1, l.lift);
      tmp.p.set((px + 3 + up * 2 - width / 2) * k, (height / 2 - (py + 7 + up * 9 + raise * 0.35)) * k, -0.2);
      tmp.e.set(0, 0, a.roll.v);
      tmp.q.setFromEuler(tmp.e);
      const ss = s * (1 + up * 0.05);
      tmp.m.compose(tmp.p, tmp.q, tmp.s.set(ss, ss, ss));
      shadowMesh.current.setMatrixAt(i, tmp.m);
      const gt = glow.current.target[i] > 0 ? glow.current.target[i] * (0.8 + 0.2 * Math.sin(t * 4)) : glow.current.target[i];
      const g = glow.current.cur[i] + (gt - glow.current.cur[i]) * Math.min(1, dt * 8);
      glow.current.cur[i] = g;
      glowAttr.setX(i, g);
      sheenAttr.setX(i, Math.max(0, a.sheen.v));
    }
    glowAttr.needsUpdate = true;
    sheenAttr.needsUpdate = true;
    mesh.current.instanceMatrix.needsUpdate = true;
    shadowMesh.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={shadowMesh} args={[shadow.geo, shadow.mat, 2]} frustumCulled={false} renderOrder={-1} />
      <instancedMesh ref={mesh} args={[geometry, material, 2]} frustumCulled={false} />
    </>
  );
}

/** The shadow quad is this much bigger than the card, to leave room for the blur. */
const SHADOW_PAD = 1.3;
/** Hero cards are drawn this many times thicker than table cards. */
const HERO_THICKNESS = 4;

/** A blurred rounded card silhouette in the shadow colour, painted once. */
function shadowTexture() {
  const W = 128;
  const H = Math.round((W * CARD.h) / CARD.w);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const w = W / SHADOW_PAD;
  const h = H / SHADOW_PAD;
  // Draw the card far off the canvas and let only its blurred shadow land on it (ctx.filter is
  // not everywhere; shadowBlur is).
  g.shadowColor = PALETTE.shade;
  g.shadowBlur = 9;
  g.shadowOffsetX = 10000;
  g.fillStyle = PALETTE.shade;
  g.beginPath();
  g.roundRect((W - w) / 2 - 10000, (H - h) / 2, w, h, w * 0.09);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
