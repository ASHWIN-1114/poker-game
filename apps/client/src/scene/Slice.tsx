// The vertical slice at `?slice` (plan 1.6, art direction §10.4): the real table, cards and chips,
// the baked room-shell corner, and one seat per character candidate from decision 40, (a)
// Quaternius and (b) MPFB, both on the same chair with the same retargeted clips. It proves the v2
// look in the real engine before the big rebuild, and measures it (fps, draw calls, triangles,
// texture memory) in the corner panel. `?slice&view=close` frames the two seats instead of the game view.
import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import * as THREE from "three";
import { SLICE } from "../shared/slice";
import { Cards } from "./Cards";
import { Chips } from "./Chips";
import { fitTable, FRAMING } from "./framing";
import { seatSpots } from "./layout";
import { Prop } from "./Prop";
import { Regular } from "./Regular";
import { FLOOR_Y } from "./Room";
import { Lights, Post } from "./Scene";
import { Table } from "./Table";

const CANDIDATES = [
  { name: "regular_ubc", label: "(a) Quaternius base character + scripted outfit" },
  { name: "regular_mpfb", label: "(b) MPFB / MakeHuman, CC0 suit and fedora" },
];

/** Hip point and chair spot for a seat: out from the rail, the seat ~0.5 m above the floor. */
function seatPlace(spot: ReturnType<typeof seatSpots>[number]) {
  const out = spot.normal.clone().setY(0).normalize();
  const chair = spot.character.clone().addScaledVector(out, 0.28).setY(FLOOR_Y);
  const hip = spot.character.clone().addScaledVector(out, 0.2).setY(FLOOR_Y + 0.52);
  return { chair, hip, yaw: spot.yaw + Math.PI };
}

function Camera({ close }: { close: boolean }) {
  const { camera, size } = useThree();
  const spots = useMemo(() => seatSpots(SLICE.count, 0), []);
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (close) {
      cam.position.set(0, 0.55, 1.6);
      cam.lookAt(0, 0.05, -1.4);
      cam.fov = 42;
    } else {
      const f = fitTable(spots, size.width, size.height);
      cam.position.copy(f.position);
      cam.lookAt(f.target);
      cam.fov = FRAMING.fov;
    }
    cam.updateProjectionMatrix();
  }, [camera, close, size, spots]);
  return null;
}

/** Measures what the slice costs: fps, draw calls, triangles, textures and their GPU memory. */
function Stats() {
  const { gl, scene } = useThree();
  const el = useRef<HTMLDivElement | null>(null);
  const acc = useRef({ frames: 0, time: 0, calls: 0, tris: 0, worst: 0 });
  useEffect(() => {
    gl.info.autoReset = false;
    const d = document.createElement("div");
    d.className = "slice-stats";
    document.body.appendChild(d);
    el.current = d;
    return () => {
      gl.info.autoReset = true;
      d.remove();
    };
  }, [gl]);
  useFrame((_, dt) => {
    const a = acc.current;
    a.frames++;
    a.time += dt;
    a.worst = Math.max(a.worst, dt);
    a.calls += gl.info.render.calls;
    a.tris += gl.info.render.triangles;
    gl.info.reset();
    if (a.time < 1) return;
    const seen = new Set<THREE.Texture>();
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      for (const mat of m ? (Array.isArray(m) ? m : [m]) : [])
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) seen.add(v);
    });
    let bytes = 0;
    for (const t of seen) {
      const img = t.image as { width?: number; height?: number } | undefined;
      if (img?.width && img?.height) bytes += img.width * img.height * 4 * (t.generateMipmaps || t.mipmaps?.length ? 1.33 : 1);
    }
    const s = {
      fps: Math.round(a.frames / a.time),
      worstMs: Math.round(a.worst * 1000),
      calls: Math.round(a.calls / a.frames),
      tris: Math.round(a.tris / a.frames),
      textures: seen.size,
      texMB: +(bytes / 2 ** 20).toFixed(1),
    };
    (window as unknown as { __slice: typeof s }).__slice = s;
    if (el.current)
      el.current.textContent = `${s.fps} fps (worst ${s.worstMs} ms) · ${s.calls} draw calls · ${s.tris.toLocaleString()} tris · ${s.textures} textures ≈ ${s.texMB} MB`;
    Object.assign(a, { frames: 0, time: 0, calls: 0, tris: 0, worst: 0 });
  });
  return null;
}

function Pieces() {
  const spots = useMemo(() => seatSpots(SLICE.count, 0), []);
  return (
    <>
      <Cards spots={spots} mySeat={null} />
      <Chips spots={spots} />
      {SLICE.candidates.map((seat, i) => {
        const p = seatPlace(spots[seat]);
        return (
          <group key={seat}>
            <Prop name="club_chair" size={[0.85, 1.05, 0.77]} position={p.chair} rotation={[0, p.yaw, 0]} shadows />
            <Regular name={CANDIDATES[i].name} hip={p.hip} yaw={p.yaw} every={6.5} phase={i * 3.2} />
          </group>
        );
      })}
    </>
  );
}

export default function SliceScene() {
  const close = useMemo(() => new URLSearchParams(location.search).get("view") === "close", []);
  return (
    <>
      <Canvas
        className="scene"
        shadows
        flat
        dpr={[1, 2]}
        gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
        camera={{ fov: FRAMING.fov, near: 0.05, far: 30 }}
      >
        <color attach="background" args={["#2A1C1E"]} />
        <Camera close={close} />
        <Suspense fallback={null}>
          <Environment files="/assets/env/billiard_hall_1k.hdr" environmentIntensity={0.32} />
          <Table />
          <Prop name="room_corner" size={[7.6, 3.1, 7.2]} position={[0, FLOOR_Y, 0]} />
        </Suspense>
        <Lights />
        <Pieces />
        <Post focus={close ? 3 : 7} />
        <Stats />
      </Canvas>
      <div className="slice-legend">
        <b>Vertical slice</b> (plan 1.6) — left seat {CANDIDATES[0].label}; right seat {CANDIDATES[1].label}.
        <span> Add <code>&amp;view=close</code> for a closer look.</span>
      </div>
    </>
  );
}
