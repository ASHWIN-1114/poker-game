// The player pieces for each direction: A turned-wood pegs, B vinyl figurines, C cardboard standees.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Look } from "./directions";
import { standeeTexture, woodTexture, type StandeeArt } from "./textures";

const lathe = (pts: [number, number][], seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

function useBob(seed: number, amount = 0.012) {
  const ref = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed * 1.7;
    ref.current.position.y = Math.max(0, Math.sin(t * 1.6)) * amount;
    ref.current.rotation.z = Math.sin(t * 0.9) * 0.025;
    ref.current.scale.y = 1 + Math.sin(t * 3.2) * 0.008;
  });
  return ref;
}

// ---------------------------------------------------------------------------- A. wooden pegs

export type PegHat = "top" | "beret" | "crown" | "cap" | "bow" | "scarf";

const PEG_BODY = lathe([
  [0, 0.05],
  [0.165, 0.05],
  [0.15, 0.09],
  [0.118, 0.15],
  [0.108, 0.23],
  [0.122, 0.31],
  [0.118, 0.36],
  [0.085, 0.4],
  [0.05, 0.42],
  [0, 0.425],
]);
const PEG_BASE = lathe([
  [0, 0],
  [0.172, 0],
  [0.18, 0.02],
  [0.172, 0.045],
  [0.165, 0.055],
  [0, 0.055],
]);

export function PegFigure({ look, color, hat, seed }: { look: Look; color: string; hat: PegHat; seed: number }) {
  const ref = useBob(seed);
  const paint = useMemo(() => new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.25 }), [color]);
  const skin = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#F1D2B0", roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.3 }), []);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTexture("#C89B6D", "peg"), roughness: 0.6 }), []);
  const ink = useMemo(() => new THREE.MeshStandardMaterial({ color: look.ink, roughness: 0.3 }), [look.ink]);
  const cheek = useMemo(() => new THREE.MeshStandardMaterial({ color: "#E58C84", roughness: 0.6, transparent: true, opacity: 0.75 }), []);
  const accent = useMemo(() => new THREE.MeshPhysicalMaterial({ color: hat === "crown" ? "#E7B73A" : look.ink, roughness: 0.35, clearcoat: 0.6, metalness: hat === "crown" ? 0.3 : 0 }), [hat, look.ink]);
  const hatPaint = useMemo(() => new THREE.MeshPhysicalMaterial({ color: hat === "beret" ? "#2F3F6B" : hat === "cap" ? "#E7B73A" : hat === "scarf" ? "#F4EBDD" : "#2B2A33", roughness: 0.5, clearcoat: 0.3 }), [hat]);
  return (
    <group ref={ref}>
      <mesh geometry={PEG_BASE} material={wood} castShadow receiveShadow />
      <mesh geometry={PEG_BODY} material={paint} castShadow />
      {/* Head */}
      <mesh position={[0, 0.535, 0]} material={skin} castShadow>
        <sphereGeometry args={[0.122, 40, 28]} />
      </mesh>
      {/* Painted face */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.042, 0.55, 0.112]} scale={[0.6, 1, 0.35]} material={ink}>
          <sphereGeometry args={[0.022, 16, 12]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`c${s}`} position={[s * 0.07, 0.505, 0.098]} rotation={[0, s * 0.6, 0]} scale={[1, 0.7, 0.2]} material={cheek}>
          <sphereGeometry args={[0.022, 16, 12]} />
        </mesh>
      ))}
      <mesh position={[0, 0.505, 0.114]} rotation={[0, 0, Math.PI]} material={ink}>
        <torusGeometry args={[0.026, 0.0055, 8, 24, Math.PI]} />
      </mesh>
      {hat === "top" && (
        <group position={[0, 0.62, 0]} rotation={[0, 0, 0.12]}>
          <mesh material={hatPaint} castShadow>
            <cylinderGeometry args={[0.15, 0.15, 0.016, 40]} />
          </mesh>
          <mesh position={[0, 0.08, 0]} material={hatPaint} castShadow>
            <cylinderGeometry args={[0.085, 0.09, 0.15, 40]} />
          </mesh>
          <mesh position={[0, 0.02, 0]} material={accent}>
            <cylinderGeometry args={[0.092, 0.092, 0.025, 40]} />
          </mesh>
        </group>
      )}
      {hat === "beret" && (
        <mesh position={[-0.02, 0.64, 0]} rotation={[0, 0, 0.3]} scale={[1, 0.36, 1]} material={hatPaint} castShadow>
          <sphereGeometry args={[0.14, 32, 20]} />
        </mesh>
      )}
      {hat === "crown" && (
        <group position={[0, 0.64, 0]}>
          <mesh material={accent} castShadow>
            <cylinderGeometry args={[0.09, 0.085, 0.05, 32, 1, true]} />
          </mesh>
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i / 5) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.sin(a) * 0.088, 0.045, Math.cos(a) * 0.088]} material={accent}>
                <coneGeometry args={[0.022, 0.05, 12]} />
              </mesh>
            );
          })}
        </group>
      )}
      {hat === "cap" && (
        <group position={[0, 0.6, 0]}>
          <mesh material={hatPaint} castShadow>
            <sphereGeometry args={[0.128, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
          <mesh position={[0, 0.005, 0.12]} rotation={[0.15, 0, 0]} scale={[1, 0.15, 0.7]} material={hatPaint}>
            <cylinderGeometry args={[0.1, 0.1, 0.06, 24, 1, false, -Math.PI / 2, Math.PI]} />
          </mesh>
        </group>
      )}
      {hat === "bow" && (
        <group position={[0.07, 0.64, 0.03]} rotation={[0, 0, -0.4]}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.035, 0, 0]} rotation={[0, 0, (s * Math.PI) / 2]} material={paint}>
              <coneGeometry args={[0.035, 0.07, 16]} />
            </mesh>
          ))}
        </group>
      )}
      {hat === "scarf" && (
        <mesh position={[0, 0.41, 0]} rotation={[Math.PI / 2, 0, 0]} material={hatPaint}>
          <torusGeometry args={[0.075, 0.03, 12, 32]} />
        </mesh>
      )}
    </group>
  );
}

// ---------------------------------------------------------------------------- B. vinyl figurines

export type VinylCosmetic = "beanie" | "visor" | "phones" | "crown" | "shades" | "none";

const VINYL = lathe(
  [
    [0, 0],
    [0.13, 0],
    [0.155, 0.02],
    [0.16, 0.1],
    [0.145, 0.2],
    [0.15, 0.27],
    [0.19, 0.36],
    [0.205, 0.46],
    [0.195, 0.56],
    [0.16, 0.635],
    [0.09, 0.675],
    [0, 0.685],
  ],
  56,
);

export function VinylFigure({ look, color, cosmetic, seed }: { look: Look; color: string; cosmetic: VinylCosmetic; seed: number }) {
  const ref = useBob(seed, 0.02);
  const body = useMemo(() => new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 0.75, clearcoatRoughness: 0.18, sheen: 0.3 }), [color]);
  const outline = useMemo(() => new THREE.MeshBasicMaterial({ color: look.ink, side: THREE.BackSide }), [look.ink]);
  const ink = useMemo(() => new THREE.MeshPhysicalMaterial({ color: look.ink, roughness: 0.15, clearcoat: 1 }), [look.ink]);
  const white = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#FFFFFF", roughness: 0.3, clearcoat: 0.6 }), []);
  const part = useMemo(() => new THREE.MeshPhysicalMaterial({ color: cosmetic === "crown" ? "#FFC53D" : look.players[(seed + 2) % look.players.length], roughness: 0.32, clearcoat: 0.8 }), [cosmetic, look.players, seed]);
  return (
    <group ref={ref}>
      <mesh geometry={VINYL} material={body} castShadow receiveShadow />
      <mesh geometry={VINYL} material={outline} scale={[1.06, 1.025, 1.06]} position={[0, -0.006, 0]} />
      {/* Dot eyes with a highlight */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.078, 0.5, 0.176]}>
          <mesh scale={[1, 1.3, 0.6]} material={ink}>
            <sphereGeometry args={[0.038, 20, 16]} />
          </mesh>
          <mesh position={[0.012, 0.018, 0.018]} material={white}>
            <sphereGeometry args={[0.011, 10, 8]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.425, 0.192]} rotation={[0.2, 0, Math.PI]} material={ink}>
        <torusGeometry args={[0.03, 0.008, 8, 20, Math.PI]} />
      </mesh>
      {cosmetic === "beanie" && (
        <group position={[0, 0.57, 0]}>
          <mesh material={part} castShadow>
            <sphereGeometry args={[0.18, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={part}>
            <torusGeometry args={[0.18, 0.03, 12, 40]} />
          </mesh>
          <mesh position={[0, 0.2, 0]} material={white}>
            <sphereGeometry args={[0.045, 16, 12]} />
          </mesh>
        </group>
      )}
      {cosmetic === "visor" && (
        <group position={[0, 0.58, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={part}>
            <torusGeometry args={[0.172, 0.022, 10, 40]} />
          </mesh>
          <mesh position={[0, 0, 0.2]} rotation={[0.25, 0, 0]} scale={[1, 0.12, 0.8]} material={part}>
            <cylinderGeometry args={[0.13, 0.13, 0.08, 24, 1, false, -Math.PI / 2, Math.PI]} />
          </mesh>
        </group>
      )}
      {cosmetic === "phones" && (
        <group position={[0, 0.5, 0]}>
          <mesh rotation={[0, 0, 0]} material={part}>
            <torusGeometry args={[0.215, 0.02, 10, 40, Math.PI]} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.205, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={part}>
              <cylinderGeometry args={[0.06, 0.06, 0.05, 24]} />
            </mesh>
          ))}
        </group>
      )}
      {cosmetic === "crown" && (
        <group position={[0, 0.66, 0]}>
          <mesh material={part}>
            <cylinderGeometry args={[0.1, 0.095, 0.06, 32, 1, true]} />
          </mesh>
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i / 5) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.sin(a) * 0.098, 0.05, Math.cos(a) * 0.098]} material={part}>
                <sphereGeometry args={[0.022, 12, 10]} />
              </mesh>
            );
          })}
        </group>
      )}
      {cosmetic === "shades" && (
        <group position={[0, 0.495, 0.19]}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.07, 0, 0]} material={ink}>
              <boxGeometry args={[0.1, 0.06, 0.02]} />
            </mesh>
          ))}
          <mesh material={ink}>
            <boxGeometry args={[0.24, 0.015, 0.015]} />
          </mesh>
        </group>
      )}
    </group>
  );
}

// ---------------------------------------------------------------------------- C. cardboard standees

const S = 0.66 / 600; // world units per art pixel

function standeeShape() {
  const p = (x: number, y: number) => new THREE.Vector2(x * S, y * S);
  const s = new THREE.Shape();
  const m = 16; // die-cut margin around the art (px)
  s.moveTo(p(30, 0).x, 0);
  s.lineTo(p(370, 0).x, 0);
  s.lineTo(p(370, 140).x, p(370, 140).y);
  s.quadraticCurveTo(p(372, 240).x, p(372, 240).y, p(300, 262).x, p(300, 262).y);
  // Head: centre (200, 385) in y-up art space, radius 130 + margin.
  s.absarc(200 * S, 385 * S, (130 + m) * S, -0.45, Math.PI + 0.45, false);
  s.quadraticCurveTo(p(28, 240).x, p(28, 240).y, p(30, 140).x, p(30, 140).y);
  s.closePath();
  return s;
}

export function Standee({ look, art, seed }: { look: Look; art: StandeeArt; seed: number }) {
  const ref = useRef<THREE.Group>(null!);
  const geo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(standeeShape(), { depth: 0.022, bevelEnabled: false, curveSegments: 32 });
    g.translate(-200 * S, 0, -0.011);
    return g;
  }, []);
  const mats = useMemo(() => {
    const tex = standeeTexture(look, art, `${look.id}-${seed}`);
    const t = tex.clone();
    t.repeat.set(1 / (400 * S), 1 / (600 * S));
    t.offset.set(0, 0); // extrude UVs are the shape's own x,y (before the translate)
    t.needsUpdate = true;
    return [new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 }), new THREE.MeshStandardMaterial({ color: "#C9A97A", roughness: 1 })];
  }, [look, art, seed]);
  const clip = useMemo(() => new THREE.MeshStandardMaterial({ color: look.ink, roughness: 0.5 }), [look.ink]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed * 1.3;
    ref.current.rotation.x = -0.04 + Math.sin(t * 1.4) * 0.03;
    ref.current.rotation.y = Math.sin(t * 0.7) * 0.06;
  });
  return (
    <group>
      <mesh position={[0, 0.02, 0]} material={clip} castShadow receiveShadow>
        <boxGeometry args={[0.24, 0.04, 0.09]} />
      </mesh>
      <group ref={ref} position={[0, 0.03, 0]}>
        <mesh geometry={geo} material={mats} castShadow />
      </group>
    </group>
  );
}
