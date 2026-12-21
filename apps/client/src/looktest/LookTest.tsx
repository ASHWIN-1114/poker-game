// Milestone 0: art-direction look test. Keys 1–4 switch place, C toggles comic shading.
import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Bloom, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { THEMES, themeById, type ThemeId } from "./themes";
import { LookContext } from "./Mat";
import { makeLayout } from "./layout";
import { Table } from "./Table";
import { Lights, Surroundings } from "./Sets";
import { Avatars } from "./Avatars";
import { newRig, Pieces } from "./Pieces";
import { runDemo } from "./director";
import { setMuted, startAudio } from "./sfx";

function Scene({ themeId, comic, onPhase }: { themeId: ThemeId; comic: boolean; onPhase: (p: string) => void }) {
  const theme = themeById(themeId);
  const layout = useMemo(() => makeLayout(theme), [theme]);
  const rig = useMemo(newRig, [themeId, comic]);

  useEffect(() => runDemo(rig, layout, theme, onPhase), [rig, layout, theme, onPhase]);

  return (
    <LookContext.Provider value={{ theme, comic }}>
      <color attach="background" args={[theme.bg]} />
      <fog attach="fog" args={[theme.bg, 16, 34]} />
      <Lights />
      <Surroundings />
      <Table />
      <Avatars layout={layout} register={(s, g) => (rig.avatars[s] = g)} />
      <Pieces layout={layout} rig={rig} />
      <EffectComposer multisampling={4}>
        <Bloom intensity={theme.bloom} luminanceThreshold={0.9} luminanceSmoothing={0.2} mipmapBlur />
        <Vignette offset={0.3} darkness={0.45} />
        <ToneMapping mode={ToneMappingMode.AGX} />
      </EffectComposer>
    </LookContext.Provider>
  );
}

/** FPS + draw calls for the whole frame (composer passes included). */
function Perf() {
  const acc = useRef({ frames: 0, time: 0 });
  useFrame((state, delta) => {
    const { gl } = state;
    gl.info.autoReset = false;
    const calls = gl.info.render.calls;
    const tris = gl.info.render.triangles;
    gl.info.reset();
    const a = acc.current;
    a.frames++;
    a.time += delta;
    if (a.time >= 0.5) {
      const el = document.getElementById("perf");
      if (el) el.textContent = `${Math.round(a.frames / a.time)} fps · ${calls} draw calls · ${(tris / 1000).toFixed(0)}k tris`;
      a.frames = 0;
      a.time = 0;
    }
  });
  return null;
}

export function LookTest() {
  const params = new URLSearchParams(location.search);
  const [themeId, setThemeId] = useState<ThemeId>((params.get("theme") as ThemeId) || "gameshow");
  const [comic, setComic] = useState(params.get("comic") === "1");
  const [muted, setMute] = useState(false);
  const [paused, setPaused] = useState(false);
  const [started, setStarted] = useState(false);
  const [phase, setPhase] = useState("");
  const theme = themeById(themeId);

  useEffect(() => {
    const url = new URL(location.href);
    url.searchParams.set("theme", themeId);
    url.searchParams.set("comic", comic ? "1" : "0");
    history.replaceState(null, "", url);
  }, [themeId, comic]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = THEMES.find((x) => x.key === e.key);
      if (t) setThemeId(t.id);
      else if (e.key === "c" || e.key === "C") setComic((c) => !c);
      else if (e.key === "m" || e.key === "M") setMute((m) => !m);
      else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => setMuted(muted), [muted]);
  useEffect(() => {
    if (paused) gsap.globalTimeline.pause();
    else gsap.globalTimeline.resume();
  }, [paused]);

  const start = () => {
    startAudio();
    setStarted(true);
  };

  return (
    <div className="stage" onPointerDown={start}>
      <Canvas shadows="percentage" dpr={[1, 2]} flat camera={{ position: [0, 7.4, 9.6], fov: 38 }}>
        <Scene key={`${themeId}-${comic}`} themeId={themeId} comic={comic} onPhase={setPhase} />
        <OrbitControls makeDefault target={[0, 0, 0.2]} enablePan={false} minDistance={6} maxDistance={16} minPolarAngle={0.35} maxPolarAngle={1.3} />
        <Perf />
      </Canvas>

      <div className="hud-top">
        <div className="title">LOOK TEST</div>
        <div className="theme-name">
          {theme.name}
          {comic && <span className="comic-tag">+ COMIC</span>}
        </div>
        <div className="blurb">{theme.blurb}</div>
      </div>
      <div id="perf" className="perf" />

      <div key={phase} className="phase">{phase}</div>

      <div className="hud-bottom">
        {THEMES.map((t) => (
          <button key={t.id} className={t.id === themeId ? "on" : ""} onClick={() => setThemeId(t.id)}>
            <b>{t.key}</b> {t.name}
          </button>
        ))}
        <button className={comic ? "on" : ""} onClick={() => setComic((c) => !c)}>
          <b>C</b> Comic shading
        </button>
        <button onClick={() => setMute((m) => !m)}>
          <b>M</b> {muted ? "Unmute" : "Mute"}
        </button>
        <button onClick={() => setPaused((p) => !p)}>
          <b>Space</b> {paused ? "Play" : "Pause"}
        </button>
      </div>

      {!started && <div className="start">Click anywhere for sound · drag to orbit</div>}
    </div>
  );
}
