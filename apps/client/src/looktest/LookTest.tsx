// Look test for plan.md 1.2: three art directions on the same table layout, switchable with keys 1–3.
// Open with ?look (or ?look=B). H hides the UI. Throwaway: deleted after the look is locked (plan 1.4).
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Html, Hud, Lightformer, OrbitControls, PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import "@fontsource-variable/fredoka";
import "@fontsource-variable/bricolage-grotesque";
import { seatSpots } from "../scene/layout";
import { LOOKS, type Look, type LookId } from "./directions";
import { PegFigure, Standee, VinylFigure, type PegHat, type VinylCosmetic } from "./figures";
import { Board, Card, ChipStack, DealerButton, LCARD, World } from "./pieces";
import { skyTexture, type StandeeArt } from "./textures";
import "./looktest.css";

const SEATS = 6;
const NAMES = ["Ashwin", "Priya", "Marco", "Dee", "Sam", "Lou"];
const STACKS = [1240, 860, 1510, 975, 420, 1105];
const PEG_HATS: PegHat[] = ["top", "top", "beret", "crown", "cap", "scarf"];
const VINYL: VinylCosmetic[] = ["none", "beanie", "phones", "crown", "visor", "shades"];
const STANDEE: StandeeArt[] = [
  { body: "#C4553A", skin: "#E9C29E", hair: "#3A2A20", hat: "none", glasses: false },
  { body: "#4C6A92", skin: "#C98E64", hair: "#2A2622", hat: "beret", glasses: false },
  { body: "#D9A441", skin: "#F0D0B0", hair: "#8A4A2A", hat: "none", glasses: true },
  { body: "#7FA37A", skin: "#8A5A3C", hair: "#1E1A17", hat: "cap", glasses: false },
  { body: "#8A5A86", skin: "#E9C29E", hair: "#C9A050", hat: "bowler", glasses: false },
  { body: "#3D3557", skin: "#B57A52", hair: "#2A2622", hat: "none", glasses: true },
];
const BOARD = ["Kh", "9s", "9d", "Qc", "2h"];
const HOLE = ["As", "Kd"];

function readLook(): LookId {
  const v = new URLSearchParams(location.search).get("look")?.toUpperCase();
  return v === "B" || v === "C" ? v : "A";
}

function Rig({ look }: { look: Look }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    gl.toneMapping = THREE.AgXToneMapping;
    gl.toneMappingExposure = look.exposure;
    scene.background = skyTexture(look);
  }, [gl, scene, look]);
  return null;
}

function Lights({ look }: { look: Look }) {
  const key = useRef<THREE.SpotLight>(null!);
  useEffect(() => {
    key.current.target.position.set(0, 0, 0.1);
    key.current.target.updateMatrixWorld();
  }, []);
  return (
    <>
      <spotLight
        ref={key}
        position={look.id === "A" ? [0, 2.25, -0.1] : [0.6, 3.2, 1.2]}
        angle={look.id === "A" ? 0.95 : 0.8}
        penumbra={0.85}
        intensity={look.keyIntensity}
        decay={2}
        color={look.keyColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.02}
      />
      <hemisphereLight args={[look.fill[0], look.fill[1], look.fill[2]]} />
      <directionalLight position={[-2, 2.5, -3]} intensity={look.id === "B" ? 0.9 : 0.45} color={look.id === "B" ? "#C9C2FF" : "#FFE6CC"} />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2} position={[0, 4, 2]} scale={[6, 3, 1]} color="#FFF4E6" />
        <Lightformer form="rect" intensity={0.8} position={[-4, 2, -2]} scale={[3, 3, 1]} color={look.sky[0]} />
        <Lightformer form="ring" intensity={1.2} position={[4, 2, 1]} scale={2} color="#FFFFFF" />
      </Environment>
    </>
  );
}

/** Your two cards, drawn in their own layer so the table can never cut them off (plan 2.2 preview). */
function HeroHand({ look }: { look: Look }) {
  const { size } = useThree();
  const g = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    g.current.position.y = -0.98 + Math.sin(t * 1.2) * 0.012;
  });
  // Keep the pair left of the action buttons on narrow screens.
  const x = -Math.max(0, 1.9 - (size.width / size.height) * 1.0);
  return (
    <Hud renderPriority={1}>
      <PerspectiveCamera makeDefault position={[0, 0, 5]} fov={30} />
      <ambientLight intensity={1.7} />
      <directionalLight position={[1, 2, 4]} intensity={1.6} color={look.keyColor} />
      <group ref={g} position={[x, -0.98, 0]} scale={1.75}>
        <Card look={look} card={HOLE[0]} position={[-LCARD.w * 0.42, 0, 0]} rotation={[-0.25, 0.12, 0.12]} />
        <Card look={look} card={HOLE[1]} position={[LCARD.w * 0.42, 0.02, 0.01]} rotation={[-0.25, -0.12, -0.1]} />
      </group>
    </Hud>
  );
}

function TableScene({ look }: { look: Look }) {
  const spots = useMemo(() => seatSpots(SEATS, 0), []);
  return (
    <>
      <Rig look={look} />
      <Lights look={look} />
      <World look={look} />
      <Board look={look} />
      {BOARD.map((c, i) => (
        <Card key={c} look={look} card={c} position={[(i - 2) * (LCARD.w + 0.03), 0.004, 0.06]} />
      ))}
      <ChipStack look={look} at={[0, 0.002, -0.3]} counts={[6, 4, 3, 2]} />
      {spots.map((s) => {
        const p = s.character;
        // Standees turn mostly towards you, like real ones on a board; 3D pieces face the centre.
        const face = Math.atan2(Math.sin(s.yaw + Math.PI), Math.cos(s.yaw + Math.PI));
        const rotY = look.id === "C" ? face * 0.3 : face;
        const stack = s.stack;
        const bet = s.bet;
        const counts = [3 + (s.seat % 3), 2 + (s.seat % 4), 1 + (s.seat % 2), s.seat % 2];
        return (
          <group key={s.seat}>
            {s.seat !== 0 && (
              <group position={[p.x, 0, p.z]} rotation={[0, rotY, 0]} scale={look.id === "C" ? 1 : 1.1}>
                {look.id === "A" && <PegFigure look={look} color={look.players[s.seat]} hat={PEG_HATS[s.seat]} seed={s.seat} />}
                {look.id === "B" && <VinylFigure look={look} color={look.players[s.seat]} cosmetic={VINYL[s.seat]} seed={s.seat} />}
                {look.id === "C" && <Standee look={look} art={STANDEE[s.seat]} seed={s.seat} />}
              </group>
            )}
            <ChipStack look={look} at={[stack.x, 0.002, stack.z]} counts={counts} />
            {s.seat % 2 === 1 && <ChipStack look={look} at={[bet.x, 0.002, bet.z]} counts={[2, 1, 0, 0]} />}
            {s.seat === 2 && <DealerButton look={look} at={[s.button.x, 0, s.button.z]} />}
            {s.seat !== 0 && (
              <Html position={[p.x, look.id === "C" ? 0.8 : 0.9, p.z]} center zIndexRange={[10, 0]}>
                <div className={`lk-badge ${s.seat === 3 ? "turn" : ""}`}>
                  <div className="lk-name">{NAMES[s.seat]}</div>
                  <div className="lk-stack">{STACKS[s.seat].toLocaleString()}</div>
                  {s.seat === 3 && <div className="lk-timer" />}
                </div>
              </Html>
            )}
          </group>
        );
      })}
      <Html position={[0, 0.02, -0.52]} center zIndexRange={[10, 0]}>
        <div className="lk-pot">
          POT <b>1,850</b>
        </div>
      </Html>
      <HeroHand look={look} />
    </>
  );
}

export function LookTest() {
  const [id, setId] = useState<LookId>(readLook);
  const [ui, setUi] = useState(true);
  const look = LOOKS[id];
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === "1") setId("A");
      if (e.key === "2") setId("B");
      if (e.key === "3") setId("C");
      if (e.key.toLowerCase() === "h") setUi((u) => !u);
    };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, []);
  useEffect(() => {
    const url = new URL(location.href);
    url.searchParams.set("look", id);
    history.replaceState(null, "", url);
  }, [id]);
  return (
    <div className={`lk lk-${id} ${ui ? "" : "lk-noui"}`}>
      <Canvas key={id} shadows dpr={[1, 2]} gl={{ antialias: true }}>
        <PerspectiveCamera makeDefault position={[0, 4.35, 3.95]} fov={34} />
        <OrbitControls target={[0, -0.05, 0.12]} enablePan={false} minPolarAngle={0.55} maxPolarAngle={1.05} minAzimuthAngle={-0.45} maxAzimuthAngle={0.45} minDistance={4.6} maxDistance={7} />
        <TableScene look={look} />
      </Canvas>
      <div className="lk-ui">
        <div className="lk-top">
          <div className="lk-title">
            <span className="lk-key">{id}</span> {look.name}
          </div>
          <div className="lk-tag">{look.tagline}</div>
          <div className="lk-help">Keys 1 · 2 · 3 switch · H hides UI · drag to look</div>
        </div>
        <div className="lk-room">
          Room <b>K7QX</b>
        </div>
        <div className="lk-actions">
          <button className="lk-btn fold">
            Fold <kbd>F</kbd>
          </button>
          <button className="lk-btn call">
            Call 40 <kbd>C</kbd>
          </button>
          <button className="lk-btn raise">
            Raise to 120 <kbd>R</kbd>
          </button>
        </div>
        <div className="lk-emotes">
          {["👋", "😂", "😤", "👏", "🤔", "😎"].map((e) => (
            <button key={e} className="lk-emote">
              {e}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
