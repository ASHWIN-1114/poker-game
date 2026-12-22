// The v4 ring chandelier over the table (art direction v4 §5): a thin brass ring with a warm glowing
// band inside it, hung from the ceiling on three fine rods. It is the visible source of the key
// light (`Lights`), so its glow is pushed above 1 to bloom. Flat and high, so the game camera sees
// a slim ellipse at the top of the frame, not a shade that hides the back seats. 4 draw calls.
import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FLOOR_Y } from "./Room";

const CEILING = FLOOR_Y + 3.4; // casino_room.py H
const Y = CEILING - 0.2;
const R = 0.62;

export function Chandelier() {
  const rods = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.005, 0.005, CEILING - Y, 5);
    const parts = [0, 1, 2].map((i) => {
      const a = (i / 3) * Math.PI * 2;
      return g.clone().translate(Math.cos(a) * R, (CEILING - Y) / 2, Math.sin(a) * R);
    });
    const merged = mergeGeometries(parts)!;
    g.dispose();
    parts.forEach((p) => p.dispose());
    return merged;
  }, []);
  return (
    <group position={[0, Y, 0]}>
      <mesh geometry={rods}>
        <meshStandardMaterial color="#C99A3E" metalness={1} roughness={0.35} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[R, 0.04, 12, 72]} />
        <meshStandardMaterial color="#D9A845" metalness={1} roughness={0.28} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.03, 0]}>
        <torusGeometry args={[R - 0.06, 0.022, 8, 72]} />
        <meshBasicMaterial color={[4.2, 2.9, 1.5]} toneMapped={false} />
      </mesh>
      <mesh position={[0, CEILING - Y - 0.02, 0]}>
        <cylinderGeometry args={[0.16, 0.2, 0.04, 24]} />
        <meshStandardMaterial color="#C99A3E" metalness={1} roughness={0.35} />
      </mesh>
    </group>
  );
}

