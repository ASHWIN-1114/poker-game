import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Mat, useLook } from "./Mat";

export const FLOOR_Y = -1.6;

class EllipseLoop extends THREE.Curve<THREE.Vector3> {
  constructor(public rx: number, public rz: number, public y: number) {
    super();
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    const a = t * Math.PI * 2;
    return target.set(Math.cos(a) * this.rx, this.y, Math.sin(a) * this.rz);
  }
}

function ellipse(rx: number, rz: number) {
  const s = new THREE.Shape();
  s.absellipse(0, 0, rx, rz, 0, Math.PI * 2, false, 0);
  return s;
}

/** Flat elliptical slab, top at y = depth (mesh-local). Optional hole makes a ring. */
function slab(rx: number, rz: number, depth: number, hole?: [number, number]) {
  const s = ellipse(rx, rz);
  if (hole) {
    const h = new THREE.Path();
    h.absellipse(0, 0, hole[0], hole[1], 0, Math.PI * 2, true, 0);
    s.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 96 });
  g.rotateX(-Math.PI / 2);
  return g;
}

const tube = (rx: number, rz: number, y: number, r: number) => new THREE.TubeGeometry(new EllipseLoop(rx, rz, y), 160, r, 16, true);

export function Table() {
  const { theme: t } = useLook();
  const g = useMemo(
    () => ({
      felt: slab(t.rx, t.rz, 0.1),
      rail: tube(t.rx + 0.06, t.rz + 0.06, 0.03, 0.14),
      trim: tube(t.rx + 0.22, t.rz + 0.22, -0.12, 0.035),
      apron: slab(t.rx + 0.24, t.rz + 0.24, 0.42),
      paper1: slab(t.rx + 0.16, t.rz + 0.16, 0.05, [t.rx - 0.02, t.rz - 0.02]),
      paper2: slab(t.rx + 0.3, t.rz + 0.3, 0.06),
      paper3: slab(t.rx + 0.42, t.rz + 0.42, 0.06),
    }),
    [t],
  );

  const feltRough = t.id === "space" ? 0.7 : 0.95;
  const metal = t.id === "paper" ? 0 : 0.85;

  return (
    <group>
      <mesh geometry={g.felt} position-y={-0.1} receiveShadow>
        <Mat color={t.felt} rough={feltRough} />
      </mesh>

      {t.id === "paper" ? (
        <>
          <mesh geometry={g.paper1} position-y={-0.03} castShadow receiveShadow>
            <Mat color={t.rail} />
          </mesh>
          <mesh geometry={g.paper2} position-y={-0.16} castShadow receiveShadow>
            <Mat color={t.trim} />
          </mesh>
          <mesh geometry={g.paper3} position-y={-0.28} castShadow receiveShadow>
            <Mat color={t.base} />
          </mesh>
          <mesh position-y={(FLOOR_Y - 0.28) / 2} castShadow receiveShadow>
            <cylinderGeometry args={[0.7, 1.1, -FLOOR_Y - 0.28, 6]} />
            <Mat color={t.rail} />
          </mesh>
        </>
      ) : (
        <>
          <mesh geometry={g.rail} castShadow receiveShadow>
            <Mat color={t.rail} clearcoat={t.gloss.clearcoat} rough={t.id === "tavern" ? 0.55 : t.gloss.rough} />
          </mesh>
          <mesh geometry={g.trim} castShadow>
            <Mat color={t.trim} metal={metal} rough={0.3} outlineWidth={0.012} />
          </mesh>
          <mesh geometry={g.apron} position-y={-0.55} castShadow receiveShadow>
            <Mat color={t.base} clearcoat={t.id === "gameshow" ? 0.6 : 0} rough={0.5} />
          </mesh>
          {t.id !== "space" && (
            <mesh position-y={(FLOOR_Y - 0.55) / 2} castShadow receiveShadow>
              <cylinderGeometry args={[0.55, 0.9, -FLOOR_Y - 0.55, 24]} />
              <Mat color={t.base} rough={0.5} />
            </mesh>
          )}
        </>
      )}

      {t.id === "gameshow" && <Marquee />}
      {t.id === "space" && <HoverGlow />}
    </group>
  );
}

/** Ring of chasing bulbs around the apron. */
function Marquee() {
  const { theme: t } = useLook();
  const count = 56;
  const ref = useRef<THREE.InstancedMesh>(null);
  const on = useMemo(() => new THREE.Color("#FFE08A").multiplyScalar(3.2), []);
  const off = useMemo(() => new THREE.Color("#8A5A2A"), []);
  const tmp = useMemo(() => new THREE.Color(), []);
  const placed = useRef(false);

  useFrame((state) => {
    const m = ref.current;
    if (!m) return;
    if (!placed.current) {
      const o = new THREE.Object3D();
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        o.position.set(Math.cos(a) * (t.rx + 0.25), -0.34, Math.sin(a) * (t.rz + 0.25));
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
      placed.current = true;
    }
    const step = Math.floor(state.clock.elapsedTime * 6);
    for (let i = 0; i < count; i++) {
      tmp.copy((i + step) % 3 === 0 ? off : on);
      m.setColorAt(i, tmp);
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]}>
      <sphereGeometry args={[0.055, 12, 8]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

function HoverGlow() {
  const { theme: t } = useLook();
  const ring = useMemo(() => tube(t.rx * 0.7, t.rz * 0.7, -0.9, 0.06), [t]);
  const ref = useRef<THREE.Mesh>(null);
  useFrame((s) => {
    if (ref.current) ref.current.position.y = Math.sin(s.clock.elapsedTime * 1.5) * 0.04;
  });
  return (
    <group>
      <mesh ref={ref} geometry={ring}>
        <Mat basic color={t.accent} glow={2.5} />
      </mesh>
      <mesh position-y={-1.25} rotation-x={Math.PI}>
        <coneGeometry args={[t.rx * 0.75, 0.7, 48, 1, true]} />
        <Mat basic color={t.accent} transparent opacity={0.12} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
