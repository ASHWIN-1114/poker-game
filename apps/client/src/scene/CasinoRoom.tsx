// The casino card room (art direction v3 §5) from `npm run asset -- casino_room`: the walls,
// furniture and carpet come baked (unlit, two draw calls). The neon signs and the marquee bulbs are
// kept apart in the file so they can live: neon is pushed above 1 so it blooms and hums a little,
// and the bulbs chase (each bulb's UV.x is its place in the chase). Missing file: nothing is drawn,
// the table still plays.
import { Component, Suspense, useMemo, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

const bulbMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, color: { value: new THREE.Color(1.0, 0.82, 0.5) } },
    vertexShader: /* glsl */ `
      varying float vPhase;
      void main() {
        vPhase = uv.x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform vec3 color;
      varying float vPhase;
      void main() {
        float on = step(fract(vPhase - time * 0.9), 0.34);
        gl_FragColor = vec4(color * mix(0.55, 3.2, on), 1.0);
      }`,
  });

function Model() {
  const { scene } = useGLTF("/assets/models/casino_room.glb", false, true);
  const { root, bulbs, neon } = useMemo(() => {
    const root = scene.clone();
    const bulbs = bulbMaterial();
    const neon: { mat: THREE.MeshBasicMaterial; base: THREE.Color; seed: number }[] = [];
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.MeshBasicMaterial;
      if (mat.name === "Bulbs") m.material = bulbs;
      else if (mat.name.startsWith("Neon_")) {
        const own = mat.clone();
        m.material = own;
        neon.push({ mat: own, base: mat.color.clone().multiplyScalar(3.4), seed: neon.length * 1.7 });
      }
    });
    return { root, bulbs, neon };
  }, [scene]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    bulbs.uniforms.time.value = t;
    for (const n of neon) n.mat.color.copy(n.base).multiplyScalar(0.93 + 0.07 * Math.sin(t * 2.1 + n.seed) + (Math.sin(t * 23 + n.seed * 5) > 0.985 ? -0.25 : 0));
  });
  return <primitive object={root} />;
}

class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.warn("casino room failed to load", e);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** The room, standing on the floor at `y` (its origin is the floor under the table centre). */
export function CasinoRoom({ y }: { y: number }) {
  return (
    <Guard>
      <Suspense fallback={null}>
        <group position={[0, y, 0]}>
          <Model />
        </group>
      </Suspense>
    </Guard>
  );
}
