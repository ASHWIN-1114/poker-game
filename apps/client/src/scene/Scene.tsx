// The 3D table scene: renderer, lights, generated environment, backdrop, limited camera, post-processing, and all table pieces.
import { memo, Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls, PerformanceMonitor } from "@react-three/drei";
import { Bloom, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useApp } from "../state/store";
import { Cards } from "./table/Cards";
import { Chips } from "./table/Chips";
import { Fx } from "./fx/Fx";
import { Ripples } from "./fx/Ripples";
import { HeroHand } from "./table/HeroHand";
import { bannerBottom, fitOverview, fitTable, FRAMING, type Framing } from "../layout/framing";
import { useUi } from "../state/ui";
import { boardSpot, CAMERA_HOME, seatSpots, type SeatSpot } from "../layout/layout";
import { useStage } from "../state/stage";
import { flare, pushAmount, PUSH_RELEASE, shakeAngles } from "../anim/dramaMotion";
import { Stamp } from "./fx/Stamp";
import { Seats } from "./seats/Seats";
import { Table } from "./table/Table";
import { PALETTE } from "./theme";
import { Backdrop, BlobShadows } from "./backdrop/Backdrop";
import { Prewarm } from "./Prewarm";

const DEG = Math.PI / 180;

const KEY_INTENSITY = 30;

function Lights() {
  const spot = useRef<THREE.SpotLight>(null!);
  useEffect(() => {
    spot.current.target.position.set(0, 0, 0);
    spot.current.target.updateMatrixWorld();
  }, []);
  // The all-in flare (J.3): the key light flashes up as the shove lands, then dies back.
  const flareAt = useRef(-10);
  useEffect(() => useStage.subscribe((st, prev) => void (st.stamp && st.stamp !== prev.stamp && (flareAt.current = performance.now() / 1000))), []);
  useFrame(() => {
    const f = flare(performance.now() / 1000 - flareAt.current);
    const next = KEY_INTENSITY * (1 + 0.7 * f);
    if (spot.current.intensity !== next) spot.current.intensity = next;
  });
  return (
    <>
      {/* Warm key light from above: soft-edged pool over the felt, the one shadow caster */}
      <spotLight
        ref={spot}
        position={[0, 2.5, 0.15]}
        angle={0.78}
        penumbra={0.8}
        intensity={KEY_INTENSITY}
        decay={2}
        color={PALETTE.keyLight}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.015}
        shadow-camera-near={1}
        shadow-camera-far={4}
      />
      {/* Soft fill so the rail and the backdrop never go black */}
      <hemisphereLight args={[PALETTE.fillSky, PALETTE.fillGround, 0.35]} />
      {/* Cool rim from behind to separate the table from the background */}
      <directionalLight position={[0, 2.2, -4]} intensity={0.5} color={PALETTE.rimLight} />
    </>
  );
}

/** Generated environment for brass and chip reflections: Lightformers rendered once into a cube map. */
function Studio() {
  return (
    <Environment frames={1} resolution={256} environmentIntensity={0.45}>
      <Lightformer form="rect" intensity={2.2} color={PALETTE.keyLight} position={[0, 4, 0]} scale={[3.5, 3.5, 1]} />
      <Lightformer form="rect" intensity={1.2} color={PALETTE.rimLight} position={[0, 1.2, -5]} scale={[9, 1.2, 1]} />
      <Lightformer form="rect" intensity={0.7} color={PALETTE.fillSky} position={[-5, 1, 1]} scale={[6, 1, 1]} />
      <Lightformer form="rect" intensity={0.7} color={PALETTE.fillSky} position={[5, 1, 1]} scale={[6, 1, 1]} />
      <Lightformer form="ring" intensity={1.5} color={PALETTE.brassHi} position={[0, 3, 4]} scale={2} />
    </Environment>
  );
}

/**
 * The camera's home is fitted to the screen size and the table (plan 2.1, layout/framing.ts): a
 * mostly top-down view from your side while the hand is played, straight down once the betting is
 * over (the stage's `overview`, Y12).
 */
function useHome(spots: SeatSpot[]): Framing {
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const overview = useStage((s) => s.overview);
  const play = useMemo(() => fitTable(spots, Math.max(1, width), Math.max(1, height)), [spots, width, height]);
  const above = useMemo(() => fitOverview(spots, Math.max(1, width), Math.max(1, height)), [spots, width, height]);
  const home = overview ? above : play;
  // The HUD's result banner sits just above the board, under every seat badge.
  useEffect(() => useUi.getState().set({ bannerY: Math.round(bannerBottom(home, Math.max(1, width), Math.max(1, height))) }), [home, width, height]);
  return home;
}

const sway = new THREE.Vector3();
const focusPt = new THREE.Vector3();
const lookPt = new THREE.Vector3();
const BOARD_CENTRE = boardSpot(2);
const shakeOut = { pitch: 0, roll: 0 };

interface Push {
  start: number;
  life: number;
  rise: number;
  seat: number | null;
  strength: number;
  /** The showdown's winner cut: a sideways pan only (no tilt, no zoom), so no seat leaves the frame. */
  pan: boolean;
}

/**
 * In the lobby the camera drifts slowly round the empty table; at the table it is the user's.
 * Big moments (the stage's `focus`, J.3/J.4) push it in: it narrows and turns a little toward the
 * shover or the board, on top of wherever the user has orbited, then eases back. An all-in landing
 * and a monster hand also shake it briefly (J.7). Reduce motion turns both off; the shake toggle, the shake.
 */
function CameraRig({ home, idle, spots, mySeat }: { home: Framing; idle: boolean; spots: SeatSpot[]; mySeat: number | null }) {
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
  // Every new hand starts from the default view, wherever the user looked around during the last one.
  useEffect(
    () =>
      useApp.subscribe((st, prev) => {
        const n = st.view?.handNo ?? 0;
        if (n > 0 && n !== (prev.view?.handNo ?? 0)) go();
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const push = useRef<Push | null>(null);
  const baseFov = useRef<number | null>(null);
  useEffect(
    () =>
      useStage.subscribe((st, prev) => {
        const f = st.focus;
        if (!f || f === prev.focus || useUi.getState().reduceMotion) return;
        // From straight above a sideways look spins the whole view: the winner pan is left out there (Y12).
        if (st.overview && f.seat !== null && f.windupMs === 0) return;
        push.current = { start: performance.now() / 1000, life: f.ms / 1000, rise: f.windupMs > 0 ? f.windupMs / 1000 : 0.35, seat: f.seat, strength: f.strength, pan: f.seat !== null && f.windupMs === 0 };
      }),
    [],
  );
  // Screen shake: the all-in's chips hitting the felt (as hard as its push), a quads-or-better banner.
  const shake = useRef({ start: -10, strength: 0 });
  useEffect(
    () =>
      useStage.subscribe((st, prev) => {
        const ui = useUi.getState();
        if (!ui.shake || ui.reduceMotion) return;
        let strength = 0;
        if (st.stamp && st.stamp !== prev.stamp) strength = 0.55 + 0.45 * (st.focus?.strength ?? 0.6);
        else if (st.banner && st.banner !== prev.banner && st.banner.tier >= 7) strength = 0.5;
        if (strength > 0) shake.current = { start: performance.now() / 1000, strength };
      }),
    [],
  );
  const applyShake = () => {
    const s = shake.current;
    if (s.strength <= 0 || idle) return;
    const { pitch, roll } = shakeAngles(performance.now() / 1000 - s.start, s.strength, shakeOut);
    if (pitch === 0 && roll === 0) {
      s.strength = 0;
      return;
    }
    // OrbitControls aims the camera again every frame, so this never builds up.
    camera.rotateX(pitch);
    camera.rotateZ(roll);
  };
  const applyPush = () => {
    const p = push.current;
    if (!p) return;
    const cam = camera as THREE.PerspectiveCamera;
    if (baseFov.current === null) baseFov.current = cam.fov;
    const age = performance.now() / 1000 - p.start;
    if (idle || age > p.life + PUSH_RELEASE) {
      cam.fov = baseFov.current;
      cam.updateProjectionMatrix();
      camera.lookAt(controls.current.target);
      baseFov.current = null;
      push.current = null;
      return;
    }
    const k = p.strength * pushAmount(age, p.life, p.rise);
    const spot = p.seat !== null ? spots[p.seat] : undefined;
    focusPt.copy(spot ? spot.bet : BOARD_CENTRE);
    // Your own seat is right under the camera: turn toward it less, or the table tips away.
    lookPt.copy(controls.current.target).lerp(focusPt, (p.seat !== null && p.seat === mySeat ? 0.12 : 0.2) * k);
    if (p.pan) lookPt.y = controls.current.target.y;
    if (p.pan) lookPt.z = controls.current.target.z;
    camera.lookAt(lookPt);
    // Gentle (Y12): the table now fills the screen, so a deep push would crop the seats at the edges.
    cam.fov = baseFov.current * (1 - (p.pan ? 0 : 0.06) * k);
    cam.updateProjectionMatrix();
  };
  const wasIdle = useRef(idle);
  /** The lobby drift, or the glide home after a reset. */
  const glide = (elapsed: number, dt: number) => {
    if (idle) {
      const h = homeRef.current;
      const a = Math.sin(elapsed * 0.12) * 16 * DEG;
      sway.subVectors(h.position, h.target).applyAxisAngle(THREE.Object3D.DEFAULT_UP, a);
      camera.position.copy(h.target).add(sway).addScaledVector(THREE.Object3D.DEFAULT_UP, Math.sin(elapsed * 0.09) * 0.25);
      controls.current.target.copy(h.target);
      controls.current.update();
      wasIdle.current = true;
      return;
    }
    if (wasIdle.current) {
      wasIdle.current = false;
      go(); // lobby to table: glide home
    }
    const r = reset.current;
    if (!r) return;
    const h = homeRef.current;
    r.t = Math.min(1, r.t + dt / 0.9); // a calm move between the play view and the view from above
    const k = r.t < 0.5 ? 4 * r.t ** 3 : 1 - Math.pow(-2 * r.t + 2, 3) / 2; // ease in and out
    camera.position.lerpVectors(r.fromPos, h.position, k);
    controls.current.target.lerpVectors(r.fromTarget, h.target, k);
    controls.current.update();
    if (r.t >= 1) reset.current = null;
  };
  // `data-cam` on <body>: "moving" during a glide, push or shake, "home" at rest (for e2e/shots.mcp.js).
  const camState = useRef("");
  useFrame(({ clock }, dt) => {
    glide(clock.elapsedTime, dt);
    applyPush();
    applyShake();
    const now = idle ? "idle" : reset.current || push.current || shake.current.strength > 0 ? "moving" : "home";
    if (now !== camState.current) document.body.dataset.cam = camState.current = now;
  });
  return (
    <OrbitControls
      ref={controls}
      enabled={!idle}
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.5}
      zoomSpeed={0.6}
      minAzimuthAngle={-28 * DEG}
      maxAzimuthAngle={28 * DEG}
      minPolarAngle={(90 - FRAMING.overviewPitch - 1) * DEG}
      maxPolarAngle={(90 - 40) * DEG}
      minDistance={home.distance * 0.85}
      maxDistance={home.distance * 1.15}
    />
  );
}

/** Max render resolution: the screen's own ratio, capped at 2 (retina sharp, never 3x). */
const MAX_DPR = Math.min(2, Math.max(1, window.devicePixelRatio || 1));

/**
 * Automatic resolution drop (S18, decision 80): starts at full resolution; drei's monitor nudges a 0–1
 * factor down only while fps stays under ~40 (60 Hz) for most of a 2.5 s window, and back up when it
 * recovers. dpr = 1 + factor × (MAX_DPR − 1), so a laptop that holds its frame rate never changes.
 * After 4 flips it stops at 1 so a borderline machine doesn't keep re-sharpening.
 * Sets dpr through the store, so the scene tree never re-renders.
 */
function AutoDpr() {
  const setDpr = useThree((s) => s.setDpr);
  if (MAX_DPR <= 1) return null;
  return (
    <PerformanceMonitor
      factor={1}
      step={0.25}
      flipflops={4}
      onChange={({ factor }) => setDpr(Math.round((1 + factor * (MAX_DPR - 1)) * 4) / 4)}
      onFallback={() => setDpr(1)}
    />
  );
}

function PerfMeter() {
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
      el.textContent = `${Math.round(a.frames / a.time)} fps · ${Math.round(info.render.calls / a.frames)} calls · ${Math.round(info.render.triangles / Math.max(1, a.frames)).toLocaleString()} tris · ${info.memory.textures} tex · dpr ${gl.getPixelRatio()}`;
      a.frames = 0;
      a.time = 0;
      info.reset();
    }
  });
  return null;
}

function TablePieces({ idle }: { idle: boolean }) {
  const maxSeats = useApp((s) => s.view?.settings.maxSeats ?? 9);
  const mySeat = useApp((s) => s.view?.members.find((m) => m.id === s.you)?.seat ?? null);
  // Who's seated, as a string so the spots only change when someone sits down or stands up.
  const taken = useApp((s) => (s.view?.seats ?? []).map((id) => (id ? "1" : "0")).join(""));
  const spots = useMemo(() => seatSpots(maxSeats, mySeat ?? 0, [...taken].map((c) => c === "1")), [maxSeats, mySeat, taken]);
  // Frame the seated players only: empty seats squeezed between them must not push the camera back.
  const framed = useMemo(() => (taken.includes("1") ? spots.filter((sp) => taken[sp.seat] === "1") : spots), [spots, taken]);
  const home = useHome(framed);
  return (
    <>
      <CameraRig home={home} idle={idle} spots={spots} mySeat={mySeat} />
      <Post />
      {!idle && (
        <>
          <BlobShadows spots={spots} />
          <Cards spots={spots} mySeat={mySeat} />
          <Chips spots={spots} />
          <Ripples spots={spots} />
          <Seats spots={spots} mySeat={mySeat} />
          <Fx spots={spots} mySeat={mySeat} />
          <Stamp spots={spots} mySeat={mySeat} />
          <HeroHand mySeat={mySeat} />
        </>
      )}
    </>
  );
}

/** Post-processing: bloom on emissives only (threshold 1), vignette, AgX. No depth of field (it blurred far seats). */
function Post() {
  return (
    <EffectComposer multisampling={4}>
      <Bloom luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.55} mipmapBlur />
      <Vignette offset={0.32} darkness={0.5} />
      <ToneMapping mode={ToneMappingMode.AGX} />
    </EffectComposer>
  );
}

// Memoised: app state outside the scene (room status, dialogs) must never re-render the Canvas,
// or R3F commits the whole 3D tree inside React DOM's commit (plan 2.5 console error).
// `idle`: the lobby (home, profile): the empty table drifts behind the lobby card, no seats or pieces.
export const TableScene = memo(function TableScene({ idle = false }: { idle?: boolean }) {
  const perf = useMemo(() => new URLSearchParams(location.search).has("perf"), []);
  return (
    <Canvas
      className="scene"
      shadows
      flat
      dpr={MAX_DPR}
      gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: FRAMING.fov, near: 0.05, far: 30, position: CAMERA_HOME.position.toArray() }}
    >
      <color attach="background" args={[PALETTE.void]} />
      <Studio />
      <Backdrop />
      <Suspense fallback={null}>
        <Table />
      </Suspense>
      <Lights />
      <TablePieces idle={idle} />
      <Prewarm idle={idle} />
      <AutoDpr />
      {perf && <PerfMeter />}
    </Canvas>
  );
});
