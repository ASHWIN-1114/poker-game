// Your two cards (plan 2.2), drawn in their own pass after the table (drei <Hud>), so the table, the
// rail and the camera can never cut them off. They pop up from below when dealt, flip face up, lift
// on hover, glow when they make the winning hand, and drop away on fold or when the hand is over.
// Sizes and places come from heroLayout() in framing.ts (pixels), so the camera fit keeps seat badges
// out of their way. One instanced mesh of two cards, sharing the table's card atlas and material.
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Hud, PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import { useStage } from "../../state/stage";
import { useUi } from "../../state/ui";
import { cardAtlas, cardCell, BACK_CELL } from "./cardAtlas";
import { cardGeometry, cardMaterial } from "./Cards";
import { heroLayout } from "../../layout/framing";
import { CARD } from "../../layout/layout";
import { PALETTE } from "../theme";

const FOV = 30;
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
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const L = useMemo(() => heroLayout(width, height), [width, height]);
  const geometry = useMemo(() => {
    const g = cardGeometry();
    g.setAttribute("aCell", new THREE.InstancedBufferAttribute(new Float32Array([BACK_CELL, BACK_CELL]), 1));
    g.setAttribute("aGlow", new THREE.InstancedBufferAttribute(new Float32Array(2), 1));
    return g;
  }, []);
  const material = useMemo(() => {
    const m = cardMaterial(map);
    m.roughness = 0.6;
    return m;
  }, [map]);
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  const anim = useMemo<CardAnim[]>(
    () => [0, 1].map(() => ({ x: new Spring(), y: new Spring(), roll: new Spring(), flip: new Spring(), shown: false })),
    [],
  );
  const glow = useRef({ target: [0, 0], cur: [0, 0] });
  const hover = useRef(false);
  const live = useRef({ L, offscreen: 0 });
  live.current = { L, offscreen: L.cardH * 1.4 + (height - L.cy) };

  // Hover: lift the pair while the pointer is over it.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const l = live.current.L;
      const halfW = l.spread + l.cardW / 2;
      hover.current = Math.abs(e.clientX - l.cx) < halfW && Math.abs(e.clientY - l.cy) < l.cardH / 2 + 4;
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  // Follow the stage: which cards are dealt, face up, folded, glowing.
  useEffect(() => {
    const apply = (first: boolean) => {
      const st = useStage.getState();
      const s = st.seats[seat];
      const cells = geometry.attributes.aCell as THREE.InstancedBufferAttribute;
      const hl = new Set(st.highlight);
      const off = live.current.offscreen;
      for (let k = 0; k < 2; k++) {
        const a = anim[k];
        const side = k === 0 ? -1 : 1;
        const card = s.hole?.[k] ?? null;
        const dealt = s.inHand && s.dealt > k;
        cells.setX(k, card ? cardCell(card) : BACK_CELL);
        glow.current.target[k] = card && hl.size ? (hl.has(card) ? 1 : -1) : 0;
        if (dealt && !s.folded) {
          if (!a.shown) {
            // Pop up from just below the screen, still face down, then turn over.
            a.y.snap(off);
            a.x.snap(side * live.current.L.spread * 0.4);
            a.roll.snap(-side * 0.5);
            a.flip.snap(0);
            a.shown = true;
          }
          a.x.target = side * live.current.L.spread;
          a.y.target = 0;
          a.roll.target = -side * live.current.L.roll;
          a.flip.target = card ? 1 : 0;
        } else {
          // Folded or hand over: drop out of sight, with a little toss for a fold.
          a.y.target = off;
          a.roll.target = s.folded ? -side * 0.6 : a.roll.target;
          a.x.target = s.folded ? side * live.current.L.spread * 1.6 : a.x.target;
          if (first) {
            a.y.snap(off);
            a.shown = false;
          }
        }
      }
      cells.needsUpdate = true;
    };
    apply(true);
    return useStage.subscribe((st, prev) => {
      if (st.seats[seat] !== prev.seats[seat] || st.highlight !== prev.highlight) apply(false);
    });
  }, [seat, geometry, anim]);

  const tmp = useMemo(
    () => ({ m: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, "ZYX"), s: new THREE.Vector3() }),
    [],
  );
  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30);
    const l = live.current.L;
    // Pixels → world units on the z = 0 plane of the hero camera.
    const k = (2 * DIST * Math.tan((FOV * DEG) / 2)) / height;
    const scale = (l.cardH * k) / CARD.h;
    const lift = hover.current ? l.lift : 0;
    const t = clock.elapsedTime;
    const glowAttr = geometry.attributes.aGlow as THREE.InstancedBufferAttribute;
    for (let i = 0; i < 2; i++) {
      const a = anim[i];
      // Springs at a fixed small step, so the overshoot is the same at any frame rate.
      for (let n = 0, steps = Math.ceil(dt / (1 / 120)); n < steps; n++) {
        a.x.step(dt / steps);
        a.y.step(dt / steps);
        a.roll.step(dt / steps);
        a.flip.step(dt / steps);
      }
      if (a.shown && a.y.target > 0 && a.y.v > live.current.offscreen * 0.95) a.shown = false;
      const side = i === 0 ? -1 : 1;
      const breathe = a.y.target === 0 ? Math.sin(t * 1.3 + i) * 1.5 : 0;
      const px = l.cx + a.x.v + (hover.current ? side * 6 : 0);
      const py = l.cy + a.y.v - (a.y.target === 0 ? lift : 0) + breathe;
      tmp.p.set((px - width / 2) * k, (height / 2 - py) * k, i * 0.01);
      const flip = Math.min(1, Math.max(0, a.flip.v));
      // Tilted back a touch, like cards held at the table edge; rolled into a fan.
      tmp.e.set(-0.16, (1 - flip) * Math.PI, a.roll.v);
      tmp.q.setFromEuler(tmp.e);
      tmp.m.compose(tmp.p, tmp.q, tmp.s.setScalar(a.shown ? scale : 0.0001));
      mesh.current.setMatrixAt(i, tmp.m);
      const gt = glow.current.target[i] > 0 ? glow.current.target[i] * (0.8 + 0.2 * Math.sin(t * 4)) : glow.current.target[i];
      const g = glow.current.cur[i] + (gt - glow.current.cur[i]) * Math.min(1, dt * 8);
      glow.current.cur[i] = g;
      glowAttr.setX(i, g);
    }
    glowAttr.needsUpdate = true;
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={mesh} args={[geometry, material, 2]} frustumCulled={false} />;
}
