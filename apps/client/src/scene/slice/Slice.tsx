// The vertical slice at `?slice` (plan 1.6, art direction v3): the real table, cards and chips in
// the baked casino card room, with five mascots on stools, each made different (colour, shape,
// hat, accessory) to show the customisation, cycling their clips and faces. It proves the v3 look
// in the real engine before the big rebuild, and measures it (fps, draw calls, triangles, texture
// memory) in the corner panel. `?slice&view=close` frames the far seats instead of the game view.
import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import * as THREE from "three";
import { ToneMappingMode } from "postprocessing";
import { SLICE } from "../../shared/slice";
import { Cards } from "../table/Cards";
import { Chips } from "../table/Chips";
import { fitTable, FRAMING } from "../../layout/framing";
import { seatSpots } from "../../layout/layout";
import { CasinoRoom } from "../room/CasinoRoom";
import { Chandelier } from "../room/Chandelier";
import { Mascot, type MascotLook } from "../characters/Mascot";
import { Prop } from "../room/Prop";
import { FLOOR_Y } from "../room/Room";
import { Lights, Post } from "../Scene";
import { Table } from "../table/Table";

/** One look per seat, to show what players can change. */
const LOOKS: MascotLook[] = [
  { body: "#F59E0B", accent: "#2A2466", shape: "bean", hat: "tophat", outfit: "vest", accessory: "bowtie" },
  { body: "#8B5CF6", accent: "#06B6D4", shape: "round", hat: "crown", outfit: "hawaiian", accessory: "sunglasses" },
  { body: "#06B6D4", accent: "#F59E0B", shape: "tall", hat: "cap", outfit: "hoodie", accessory: "chain" },
  { body: "#F43F5E", accent: "#2A2466", shape: "short", hat: "visor", outfit: "cardigan", accessory: "glasses" },
  { body: "#FFF1D6", accent: "#06B6D4", shape: "bean", hat: "beanie", outfit: "none", accessory: "none" },
];
const SIZE = 1.05;
const SEAT_Y = -0.36; // the mascot's bottom, below the table top (y 0)

/** Where a mascot sits: out from the rail, facing the table centre. */
function seatPlace(spot: ReturnType<typeof seatSpots>[number]) {
  const out = spot.normal.clone().setY(0).normalize();
  const seat = spot.character.clone().addScaledVector(out, 0.12).setY(SEAT_Y);
  return { seat, yaw: spot.yaw + Math.PI };
}

function Camera({ close }: { close: boolean }) {
  const { camera, size } = useThree();
  const spots = useMemo(() => seatSpots(SLICE.count, 0), []);
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (close) {
      cam.position.set(0, 0.55, 1.6);
      cam.lookAt(0, 0.42, -1.4);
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
  const stoolH = SEAT_Y - FLOOR_Y;
  return (
    <>
      <Cards spots={spots} mySeat={null} />
      <Chips spots={spots} />
      {SLICE.seats.map((seat, i) => {
        const p = seatPlace(spots[seat]);
        return (
          <group key={seat}>
            <Prop name="casino_stool" size={[0.54, stoolH, 0.54]} position={[p.seat.x, FLOOR_Y, p.seat.z]} scale={[1.1, stoolH / 0.5, 1.1]} shadows />
            <Mascot look={LOOKS[i]} seat={p.seat} yaw={p.yaw} size={SIZE} every={5.5} phase={i * 1.9} />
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
        <color attach="background" args={["#1A0E1A"]} />
        <Camera close={close} />
        <Suspense fallback={null}>
          <Environment files="/assets/env/billiard_hall_1k.hdr" environmentIntensity={0.32} />
          <Table />
          <CasinoRoom y={FLOOR_Y} />
        </Suspense>
        <Lights pendant={false} />
        <Chandelier />
        <Pieces />
        <Post focus={close ? 3 : 7} tone={ToneMappingMode.NEUTRAL} />
        <Stats />
      </Canvas>
      <div className="slice-legend">
        <b>Vertical slice</b> (plan 1.6, look v3): one mascot body for everyone; each seat shows a different colour, shape, hat and accessory.
        <span> Add <code>&amp;view=close</code> for a closer look.</span>
      </div>
    </>
  );
}
