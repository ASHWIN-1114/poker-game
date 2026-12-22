// The 3D table scene: renderer, lights, limited camera, post-processing, and all table pieces.
import { memo, Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, OrbitControls } from "@react-three/drei";
import { Bloom, DepthOfField, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useApp } from "../state/store";
import { Cards } from "./table/Cards";
import { Chips } from "./table/Chips";
import { Fx } from "./fx/Fx";
import { HeroHand } from "./table/HeroHand";
import { fitTable, FRAMING, type Framing } from "../layout/framing";
import { CAMERA_HOME, seatSpots, type SeatSpot } from "../layout/layout";
import { Room } from "./room/Room";
import { Seats } from "./characters/Seats";
import { Table } from "./table/Table";

const DEG = Math.PI / 180;

/** `pendant={false}`: the caller draws its own light fitting (the v4 slice hangs `room/Chandelier`). */
export function Lights({ pendant = true }: { pendant?: boolean }) {
  const spot = useRef<THREE.SpotLight>(null!);
  useEffect(() => {
    spot.current.target.position.set(0, 0, 0);
    spot.current.target.updateMatrixWorld();
  }, []);
  return (
    <>
      {/* Pendant key light: warm, soft-edged pool over the felt */}
      <spotLight
        ref={spot}
        position={[0, 2.5, 0.15]}
        angle={0.78}
        penumbra={0.8}
        intensity={30}
        decay={2}
        color="#FFD9A6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.015}
        shadow-camera-near={1}
        shadow-camera-far={4}
      />
      {/* Soft fill so faces and the room never go black */}
      <hemisphereLight args={["#F3D9B8", "#4E3036", 0.35]} />
      {/* Cool rim from the back bar to separate characters from the background */}
      <directionalLight position={[0, 2.2, -4]} intensity={0.5} color="#A9BCDB" />
      {pendant && <Pendant />}
    </>
  );
}

function Pendant() {
  return (
    <group position={[0, 2.25, 0.1]}>
      <mesh position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.006, 0.006, 1.2, 6]} />
        <meshStandardMaterial color="#C8A15A" metalness={1} roughness={0.35} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[0.16, 0.55, 0.26, 40, 1, true]} />
        <meshStandardMaterial color="#2F4A3E" metalness={0.3} roughness={0.45} side={THREE.FrontSide} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[0.158, 0.548, 0.258, 40, 1, true]} />
        <meshStandardMaterial color="#F6E2B8" emissive="#F2C680" emissiveIntensity={1.4} side={THREE.BackSide} />
      </mesh>
      <mesh position={[0, -0.13, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.55, 0.012, 8, 64]} />
        <meshStandardMaterial color="#C8A15A" metalness={1} roughness={0.3} />
      </mesh>
      <mesh position={[0, -0.06, 0]}>
        <sphereGeometry args={[0.07, 16, 12]} />
        <meshBasicMaterial color={[5, 3.6, 2]} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** The camera's home is fitted to the screen size and the table (plan 2.1, layout/framing.ts). */
function useHome(spots: SeatSpot[]): Framing {
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  return useMemo(() => fitTable(spots, Math.max(1, width), Math.max(1, height)), [spots, width, height]);
}

function CameraRig({ home }: { home: Framing }) {
  const controls = useRef<OrbitControlsImpl>(null!);
  const { camera, gl } = useThree();
  const homeRef = useRef(home);
  const placed = useRef(false);
  const reset = useRef<{ t: number; fromPos: THREE.Vector3; fromTarget: THREE.Vector3 } | null>(null);
  const go = () => {
    reset.current = { t: 0, fromPos: camera.position.clone(), fromTarget: controls.current.target.clone() };
  };
  // A new home (resize, seat count): glide there. The very first one is a cut.
  useEffect(() => {
    homeRef.current = home;
    if (!placed.current) {
      placed.current = true;
      camera.position.copy(home.position);
      controls.current.target.copy(home.target);
      controls.current.update();
      return;
    }
    go();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [home]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "v" || e.key === "V") && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) go();
    };
    gl.domElement.addEventListener("dblclick", go);
    window.addEventListener("keydown", onKey);
    return () => {
      gl.domElement.removeEventListener("dblclick", go);
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, gl]);
  useFrame((_, dt) => {
    const r = reset.current;
    if (!r) return;
    const h = homeRef.current;
    r.t = Math.min(1, r.t + dt / 0.6);
    const k = 1 - Math.pow(1 - r.t, 3);
    camera.position.lerpVectors(r.fromPos, h.position, k);
    controls.current.target.lerpVectors(r.fromTarget, h.target, k);
    controls.current.update();
    if (r.t >= 1) reset.current = null;
  });
  return (
    <OrbitControls
      ref={controls}
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.5}
      zoomSpeed={0.6}
      minAzimuthAngle={-28 * DEG}
      maxAzimuthAngle={28 * DEG}
      minPolarAngle={(90 - 62) * DEG}
      maxPolarAngle={(90 - 30) * DEG}
      minDistance={home.distance * 0.85}
      maxDistance={home.distance * 1.15}
    />
  );
}

export function PerfMeter() {
  const { gl } = useThree();
  const el = useMemo(() => {
    const d = document.createElement("div");
    d.className = "perf";
    document.body.appendChild(d);
    return d;
  }, []);
  const acc = useRef({ frames: 0, time: 0 });
  useEffect(() => {
    gl.info.autoReset = false;
    return () => {
      gl.info.autoReset = true;
      el.remove();
    };
  }, [el, gl]);
  useFrame((_, dt) => {
    const a = acc.current;
    a.frames++;
    a.time += dt;
    if (a.time >= 0.5) {
      const info = gl.info;
      el.textContent = `${Math.round(a.frames / a.time)} fps · ${Math.round(info.render.calls / a.frames)} calls · ${Math.round(info.render.triangles / Math.max(1, a.frames)).toLocaleString()} tris · ${info.memory.textures} tex`;
      a.frames = 0;
      a.time = 0;
      info.reset();
    }
  });
  return null;
}

function TablePieces() {
  const maxSeats = useApp((s) => s.view?.settings.maxSeats ?? 9);
  const mySeat = useApp((s) => s.view?.members.find((m) => m.id === s.you)?.seat ?? null);
  const spots = useMemo(() => seatSpots(maxSeats, mySeat ?? 0), [maxSeats, mySeat]);
  const home = useHome(spots);
  return (
    <>
      <CameraRig home={home} />
      <Post focus={home.distance} />
      <Cards spots={spots} mySeat={mySeat} />
      <Chips spots={spots} />
      <Seats spots={spots} mySeat={mySeat} />
      <Fx spots={spots} mySeat={mySeat} />
      <HeroHand mySeat={mySeat} />
    </>
  );
}

/** Post-processing; `tone` defaults to AgX (the game). The v3 slice uses Neutral, which keeps saturated colours. */
export function Post({ focus, tone = ToneMappingMode.AGX }: { focus: number; tone?: ToneMappingMode }) {
  return (
    <EffectComposer multisampling={4}>
      <DepthOfField focusDistance={focus} focusRange={3.4} bokehScale={2.2} />
      <Bloom luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.55} mipmapBlur />
      <Vignette offset={0.32} darkness={0.5} />
      <ToneMapping mode={tone} />
    </EffectComposer>
  );
}

// Memoised: app state outside the scene (room status, dialogs) must never re-render the Canvas,
// or R3F commits the whole 3D tree inside React DOM's commit (plan 2.5 console error).
export const TableScene = memo(function TableScene() {
  const perf = useMemo(() => new URLSearchParams(location.search).has("perf"), []);
  return (
    <Canvas
      className="scene"
      shadows
      flat
      dpr={[1, 2]}
      gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: FRAMING.fov, near: 0.05, far: 30, position: CAMERA_HOME.position.toArray() }}
    >
      <color attach="background" args={["#2A1C1E"]} />
      <Suspense fallback={null}>
        <Environment files="/assets/env/billiard_hall_1k.hdr" environmentIntensity={0.32} />
        <Room />
        <Table />
      </Suspense>
      <Lights />
      <TablePieces />
      {perf && <PerfMeter />}
    </Canvas>
  );
});
