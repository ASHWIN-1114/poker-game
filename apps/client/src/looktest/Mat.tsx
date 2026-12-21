// One material component for the whole look test, so "comic mode" can swap
// every surface to toon shading + ink outlines in one place.
import { createContext, useContext } from "react";
import * as THREE from "three";
import { Outlines } from "@react-three/drei";
import type { Theme } from "./themes";
import { paperGrain, toonRamp } from "./textures";

export const LookContext = createContext<{ theme: Theme; comic: boolean }>(null!);
export const useLook = () => useContext(LookContext);

export const INK = "#1d1626";

interface MatProps {
  color?: string;
  rough?: number;
  metal?: number;
  clearcoat?: number;
  emissive?: string;
  emissiveIntensity?: number;
  map?: THREE.Texture | null;
  transparent?: boolean;
  opacity?: number;
  outline?: boolean;
  outlineWidth?: number;
  side?: THREE.Side;
  /** Unlit glow (bulbs, windows); also used for bloom. */
  basic?: boolean;
  /** Brightness multiplier for basic materials; above 1 blooms. */
  glow?: number;
}

export function Mat(p: MatProps) {
  const { theme, comic } = useLook();
  const shared: Record<string, unknown> = {};
  if (p.color) shared.color = p.color;
  const map = p.map === undefined ? (theme.id === "paper" ? paperGrain() : null) : p.map;
  if (map) shared.map = map;
  if (p.transparent) {
    shared.transparent = true;
    shared.opacity = p.opacity ?? 1;
    shared.depthWrite = false;
  }
  if (p.side !== undefined) shared.side = p.side;

  if (p.basic) {
    if (p.color && p.glow) shared.color = new THREE.Color(p.color).multiplyScalar(p.glow);
    if (!p.map) delete shared.map;
    return <meshBasicMaterial {...shared} toneMapped={false} />;
  }

  const lit: Record<string, unknown> = { ...shared };
  if (p.emissive) {
    lit.emissive = p.emissive;
    lit.emissiveIntensity = p.emissiveIntensity ?? 1;
  }

  if (comic) {
    return (
      <>
        <meshToonMaterial {...lit} gradientMap={toonRamp()} />
        {/* drei Outlines: without "screenspace" the thickness is in pixels (its shader branches are swapped vs. the prop name). */}
        {p.outline !== false && <Outlines thickness={(p.outlineWidth ?? 0.022) * 120} color={INK} />}
      </>
    );
  }

  const rough = p.rough ?? theme.gloss.rough;
  const clearcoat = p.clearcoat ?? 0;
  if (clearcoat > 0) {
    return (
      <meshPhysicalMaterial {...lit} roughness={rough} metalness={p.metal ?? 0} clearcoat={clearcoat} clearcoatRoughness={0.15} />
    );
  }
  return <meshStandardMaterial {...lit} roughness={rough} metalness={p.metal ?? 0} />;
}
