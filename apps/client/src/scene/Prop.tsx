// A built 3D asset (plan 1.5): `npm run asset -- <name>` writes /assets/models/<name>.glb, this
// draws it. Meshopt + WebP compressed (drei's useGLTF wires the meshopt decoder). While it loads,
// or if it fails, a soft placeholder block of the same size stands in (art-direction rule 6), so a
// missing file never breaks the table. Keep props out of <StaticMerge> (it merges once, at mount).
import { Component, Suspense, useMemo, type ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import type { ThreeElements } from "@react-three/fiber";
import * as THREE from "three";

type Props = ThreeElements["group"] & {
  name: string;
  /** Placeholder size [w, h, d] in metres, standing on the origin like the built model. */
  size: [number, number, number];
  shadows?: boolean;
};

const placeholderMat = new THREE.MeshStandardMaterial({ color: "#3A2A24", roughness: 0.8, transparent: true, opacity: 0.6 });

function Placeholder({ size }: { size: [number, number, number] }) {
  return (
    <mesh position={[0, size[1] / 2, 0]} material={placeholderMat}>
      <boxGeometry args={size} />
    </mesh>
  );
}

class Guard extends Component<{ fallback: ReactNode; name: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.warn(`prop "${this.props.name}" failed to load; showing a placeholder`, e);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Model({ name, shadows }: { name: string; shadows?: boolean }) {
  const { scene } = useGLTF(`/assets/models/${name}.glb`, false, true);
  // Each use gets its own node tree; geometry and materials stay shared.
  const copy = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = !!shadows;
    });
    return c;
  }, [scene, shadows]);
  return <primitive object={copy} />;
}

export function Prop({ name, size, shadows, ...group }: Props) {
  const fallback = <Placeholder size={size} />;
  return (
    <group {...group}>
      <Guard fallback={fallback} name={name}>
        <Suspense fallback={fallback}>
          <Model name={name} shadows={shadows} />
        </Suspense>
      </Guard>
    </group>
  );
}
