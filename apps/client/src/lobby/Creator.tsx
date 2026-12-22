// Name + character creator: presets, every option in the avatar schema, a random button, and a
// live 3D preview lit like the table.
import { Suspense, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import * as THREE from "three";
import {
  ACCESSORY,
  avatarKey,
  BODY,
  BROWS,
  EXTRAS,
  EYE_COLORS,
  EYES,
  HAIR,
  HAIR_COLORS,
  HAT,
  HEAD,
  MOUTH,
  OUTFIT,
  OUTFIT_COLORS,
  PRESETS,
  randomAvatar,
  SKIN_TONES,
  type Avatar,
} from "@poker/protocol";
import { Character } from "../scene/characters/Character";
import type { Mood } from "../state/stage";

function Turntable({ avatar }: { avatar: Avatar }) {
  const g = useRef<THREE.Group>(null!);
  const moodRef = useRef({ mood: "idle" as Mood, at: 0, folded: false, thinking: false, away: false, look: null as THREE.Vector3 | null });
  const drag = useRef({ on: false, x: 0, yaw: 0.35, vel: 0 });
  useFrame((_, dt) => {
    const d = drag.current;
    if (!d.on) d.yaw += Math.sin(performance.now() / 2600) * dt * 0.25;
    g.current.rotation.y = d.yaw;
  });
  return (
    <group
      ref={g}
      onPointerDown={(e) => {
        drag.current.on = true;
        drag.current.x = e.clientX;
        (e.target as Element)?.setPointerCapture?.(e.pointerId);
      }}
      onPointerUp={() => (drag.current.on = false)}
      onPointerMove={(e) => {
        if (!drag.current.on) return;
        drag.current.yaw += (e.clientX - drag.current.x) * 0.01;
        drag.current.x = e.clientX;
      }}
    >
      <Character key={avatarKey(avatar)} avatar={avatar} moodRef={moodRef} />
    </group>
  );
}

export function AvatarPreview({ avatar }: { avatar: Avatar }) {
  return (
    <Canvas className="preview" camera={{ position: [0, 0.62, 2.0], fov: 26 }} onCreated={({ camera }) => camera.lookAt(0, 0.32, 0)} shadows dpr={[1, 2]}>
      <color attach="background" args={["#3A2428"]} />
      <Suspense fallback={null}>
        <Environment files="/assets/env/billiard_hall_1k.hdr" environmentIntensity={0.4} />
      </Suspense>
      <spotLight position={[0.6, 2, 1.6]} angle={0.5} penumbra={0.8} intensity={12} color="#FFD9A6" castShadow />
      <directionalLight position={[-1, 1, -1.5]} intensity={0.6} color="#A9BCDB" />
      <group position={[0, -0.05, 0]}>
        <Turntable avatar={avatar} />
        <mesh position={[0, 0.07, 0.32]} castShadow receiveShadow>
          <boxGeometry args={[0.9, 0.08, 0.16]} />
          <meshStandardMaterial color="#6B2E2A" roughness={0.6} />
        </mesh>
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]} receiveShadow>
        <circleGeometry args={[1.4, 48]} />
        <meshStandardMaterial color="#2F6E57" roughness={1} />
      </mesh>
    </Canvas>
  );
}

const LABELS: Record<string, string> = {
  side: "side part",
  cap: "flat cap",
  tophat: "top hat",
  bowtie: "bow tie",
  hawaiian: "Hawaiian",
};
const label = (s: string) => LABELS[s] ?? s;

function Options<T extends string>({ title, values, value, onChange }: { title: string; values: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="opt">
      <div className="opt-title">{title}</div>
      <div className="chips">
        {values.map((v) => (
          <button key={v} className={`chip${v === value ? " on" : ""}`} onClick={() => onChange(v)}>
            {label(v)}
          </button>
        ))}
      </div>
    </div>
  );
}

function Swatches({ title, colors, value, onChange }: { title: string; colors: readonly string[]; value: string; onChange: (c: string) => void }) {
  return (
    <div className="opt">
      <div className="opt-title">{title}</div>
      <div className="swatches">
        {colors.map((c) => (
          <button key={c} aria-label={c} className={`swatch${c.toLowerCase() === value.toLowerCase() ? " on" : ""}`} style={{ background: c }} onClick={() => onChange(c)} />
        ))}
      </div>
    </div>
  );
}

export function Creator({
  initial,
  error,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: { name: string; avatar: Avatar } | null;
  error?: string | null;
  submitLabel: string;
  onSubmit: (p: { name: string; avatar: Avatar }) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [a, setA] = useState<Avatar>(initial?.avatar ?? PRESETS[Math.floor(Math.random() * PRESETS.length)].avatar);
  const set = <K extends keyof Avatar>(k: K) => (v: Avatar[K]) => setA((x) => ({ ...x, [k]: v }));
  const skinIdx = useMemo(() => SKIN_TONES.map(String), []);
  const valid = name.trim().length > 0;
  return (
    <div className="creator">
      <div className="creator-preview">
        <AvatarPreview avatar={a} />
        <div className="presets-row">
          {PRESETS.map((p) => (
            <button key={p.id} className="chip" onClick={() => setA(p.avatar)}>
              {p.label}
            </button>
          ))}
          <button className="chip accent" onClick={() => setA(randomAvatar())}>
            🎲 Random
          </button>
        </div>
      </div>
      <div className="creator-form panel">
        <label className="name-field">
          <span>Your name</span>
          <input autoFocus maxLength={18} value={name} placeholder="e.g. Lucky Sam" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && valid && onSubmit({ name: name.trim(), avatar: a })} />
        </label>
        {error && <div className="form-error">{error}</div>}
        <div className="opts">
          <Options title="Body" values={BODY} value={a.body} onChange={set("body")} />
          <Swatches title="Skin" colors={SKIN_TONES} value={SKIN_TONES[a.skin]} onChange={(c) => set("skin")(skinIdx.indexOf(c))} />
          <Options title="Head" values={HEAD} value={a.head} onChange={set("head")} />
          <Options title="Eyes" values={EYES} value={a.eyes} onChange={set("eyes")} />
          <Swatches title="Eye colour" colors={EYE_COLORS} value={a.eyeColor} onChange={set("eyeColor")} />
          <Options title="Brows" values={BROWS} value={a.brows} onChange={set("brows")} />
          <Options title="Mouth" values={MOUTH} value={a.mouth} onChange={set("mouth")} />
          <Options title="Extras" values={EXTRAS} value={a.extras} onChange={set("extras")} />
          <Options title="Hair" values={HAIR} value={a.hair} onChange={set("hair")} />
          <Swatches title="Hair colour" colors={HAIR_COLORS} value={a.hairColor} onChange={set("hairColor")} />
          <Options title="Hat" values={HAT} value={a.hat} onChange={set("hat")} />
          <Options title="Outfit" values={OUTFIT} value={a.outfit} onChange={set("outfit")} />
          <Swatches title="Outfit colour" colors={OUTFIT_COLORS} value={a.outfitColor} onChange={set("outfitColor")} />
          <Swatches title="Accent colour" colors={OUTFIT_COLORS} value={a.accentColor} onChange={set("accentColor")} />
          <Options title="Accessory" values={ACCESSORY} value={a.accessory} onChange={set("accessory")} />
        </div>
        <div className="btn-row">
          {onCancel && (
            <button className="btn ghost" onClick={onCancel}>
              Cancel
            </button>
          )}
          <button className="btn primary big" disabled={!valid} onClick={() => onSubmit({ name: name.trim(), avatar: a })}>
            {submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
