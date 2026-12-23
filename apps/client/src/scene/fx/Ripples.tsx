// Rings of light that spread over the felt (J.2): two small ones where a player knocks to check (one
// per knuckle rap of the check sound), one big brass one where a raise slams down. One instanced draw,
// hidden while no ring is alive. Reads the stage only; timing comes from shared/actionTiming.ts.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useStage } from "../../state/stage";
import { ACTION_MOTION, KNOCK_GAP } from "../../shared/actionTiming";
import { rippleRing } from "../../anim/actionMotion";
import type { SeatSpot } from "../../layout/layout";
import { PALETTE } from "../theme";

const POOL = 12;

interface Ring {
  start: number;
  life: number;
  strength: number;
}

const vertex = /* glsl */ `
  attribute float aRadius;
  attribute float aAlpha;
  attribute vec3 aTint;
  varying vec2 vUv;
  varying float vRadius;
  varying float vAlpha;
  varying vec3 vTint;
  void main() {
    vUv = uv;
    vRadius = aRadius;
    vAlpha = aAlpha;
    vTint = aTint;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }`;

const fragment = /* glsl */ `
  varying vec2 vUv;
  varying float vRadius;
  varying float vAlpha;
  varying vec3 vTint;
  void main() {
    if (vAlpha <= 0.001) discard;
    float r = length(vUv - 0.5) * 2.0;
    float width = 0.05 + 0.07 * vRadius;
    float ring = exp(-pow((r - vRadius) / width, 2.0));
    // A faint glow inside the ring, as if the felt under it was pressed.
    float fill = 0.18 * (1.0 - smoothstep(0.0, vRadius, r)) * step(r, 1.0);
    float a = (ring + fill) * vAlpha;
    gl_FragColor = vec4(vTint * a, a);
  }`;

export function Ripples({ spots }: { spots: SeatSpot[] }) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    g.setAttribute("aRadius", new THREE.InstancedBufferAttribute(new Float32Array(POOL), 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aAlpha", new THREE.InstancedBufferAttribute(new Float32Array(POOL), 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aTint", new THREE.InstancedBufferAttribute(new Float32Array(POOL * 3), 3));
    return g;
  }, []);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  const rings = useMemo<Ring[]>(() => Array.from({ length: POOL }, () => ({ start: 0, life: 0, strength: 0 })), []);
  const next = useRef(0);
  const live = useRef(false);

  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  useEffect(() => {
    const m = new THREE.Matrix4();
    const tints = geometry.attributes.aTint as THREE.InstancedBufferAttribute;
    const ivory = new THREE.Color(PALETTE.ivory).multiplyScalar(1.1);
    const brass = new THREE.Color(PALETTE.brassHi).multiplyScalar(1.8);
    const spawn = (at: THREE.Vector3, size: number, start: number, life: number, strength: number, tint: THREE.Color) => {
      const i = next.current++ % POOL;
      rings[i].start = start;
      rings[i].life = life;
      rings[i].strength = strength;
      m.makeScale(size, 1, size).setPosition(at.x, 0.0015, at.z);
      mesh.current.setMatrixAt(i, m);
      mesh.current.instanceMatrix.needsUpdate = true;
      tints.setXYZ(i, tint.r, tint.g, tint.b);
      tints.needsUpdate = true;
      live.current = true;
    };
    return useStage.subscribe((st, prev) => {
      if (st.seats === prev.seats) return;
      const now = performance.now() / 1000;
      for (const s of st.seats) {
        const p = prev.seats[s.seat];
        const spot = spots[s.seat];
        const a = s.action;
        if (!spot || !a || (p.action && p.action.at === a.at && p.action.kind === a.kind)) continue;
        if (a.kind === "check") {
          // Two raps on the felt just in front of the cards.
          const at = spot.cards.clone().addScaledVector(spot.normal, -0.06);
          spawn(at, 0.2, now, 0.5, 0.8, ivory);
          spawn(at, 0.26, now + KNOCK_GAP, 0.55, 1, ivory);
        } else if ((a.kind === "raise" || a.kind === "allin") && s.bet > p.bet) {
          // The slam: when the chips hit (as the director plays the clack).
          const land = ACTION_MOTION.slam.dur * ACTION_MOTION.slam.land;
          spawn(spot.bet, a.kind === "allin" ? 0.5 : 0.38, now + land, 0.6, 1, brass);
        }
      }
    });
  }, [spots, rings, geometry]);

  useFrame(() => {
    if (!live.current) return;
    const now = performance.now() / 1000;
    const radii = geometry.attributes.aRadius as THREE.InstancedBufferAttribute;
    const alphas = geometry.attributes.aAlpha as THREE.InstancedBufferAttribute;
    let any = false;
    for (let i = 0; i < POOL; i++) {
      const r = rings[i];
      const age = r.life > 0 ? (now - r.start) / r.life : 2;
      if (age <= 1) any = true;
      const { radius, alpha } = rippleRing(age);
      radii.setX(i, radius);
      alphas.setX(i, alpha * r.strength);
    }
    radii.needsUpdate = true;
    alphas.needsUpdate = true;
    live.current = any;
    mesh.current.visible = any;
  });

  return <instancedMesh ref={mesh} args={[geometry, material, POOL]} frustumCulled={false} visible={false} renderOrder={1} />;
}
