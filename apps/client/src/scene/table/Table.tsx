// The card table (art-direction v5 §4), built from code with no texture files: a procedural felt
// shader (grain, lit centre, brass betting line, embossed wordmark), a padded leather tube rail with
// a stitch line, a brushed-brass inner edge, and a dark base. Four meshes = four draw calls.
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { TABLE } from "../../layout/layout";
import { FONT, PALETTE } from "../theme";
import { RAIL_PERIMETER, tableGeometries } from "./tableGeometry";

/** Felt-edge distance of the printed betting line (inside the rail, between cards and bets). */
const BET_LINE = -0.31;
/** Embossed wordmark between the board and the near seats' bets: centre z and size in world units. */
const LOGO = { z: 0.37, w: 0.98, h: 0.09, text: "♠ ♥  TUCKER POKER  ♦ ♣" };

const NOISE = /* glsl */ `
float tHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float tNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(tHash(i), tHash(i + vec2(1, 0)), u.x), mix(tHash(i + vec2(0, 1)), tHash(i + vec2(1, 1)), u.x), u.y);
}
// Bump from a procedural height h (any units), using screen derivatives (no tangents needed).
vec3 tBump(vec3 pos, vec3 nrm, float h) {
  vec3 sx = dFdx(pos), sy = dFdy(pos);
  vec3 r1 = cross(sy, nrm), r2 = cross(nrm, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  vec3 b = abs(det) * nrm - grad;
  // Edge-on or degenerate pixels (MSAA samples past a triangle's edge): keep the plain normal, never NaN.
  return dot(b, b) > 1e-30 ? normalize(b) : nrm;
}
`;

/** Adds a `vTab` varying (table-local position) and the shared noise helpers. */
function patch(shader: THREE.WebGLProgramParametersWithUniforms, fragHead: string, after: Record<string, string>) {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vTab;\nvarying vec2 vTabUv;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvTab = position;\nvTabUv = uv;");
  let frag = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vTab;\nvarying vec2 vTabUv;\n${NOISE}\n${fragHead}`);
  for (const [chunk, code] of Object.entries(after)) frag = frag.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);
  shader.fragmentShader = frag;
}

const col = (hex: string) => ({ value: new THREE.Color(hex) });

function feltMaterial(logo: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uHi: col(PALETTE.feltHi),
      uMid: col(PALETTE.felt),
      uLo: col(PALETTE.feltLo),
      uBrass: col(PALETTE.brass),
      uLogo: { value: logo },
    });
    patch(
      shader,
      /* glsl */ `
uniform vec3 uHi, uMid, uLo, uBrass;
uniform sampler2D uLogo;
float tLogo(vec2 xz) {
  vec2 q = (xz - vec2(0.0, ${LOGO.z.toFixed(3)})) / vec2(${LOGO.w.toFixed(3)}, ${LOGO.h.toFixed(3)}) + 0.5;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 0.0;
  return texture2D(uLogo, vec2(q.x, 1.0 - q.y)).r;
}
float tFeltH(vec2 xz) {
  return (tNoise(xz * 260.0) - 0.5) * 0.00035 + (tNoise(xz * 90.0) - 0.5) * 0.0004 + tLogo(xz) * 0.002;
}
`,
      {
        color_fragment: /* glsl */ `
{
  vec2 xz = vTab.xz;
  // Soft pool of light in the middle, darker towards the rail.
  float k = length(vec2(xz.x / ${(TABLE.half + TABLE.radius).toFixed(3)}, xz.y / ${TABLE.radius.toFixed(3)}));
  vec3 felt = mix(uHi, uMid, smoothstep(-0.3, 0.6, k));
  felt = mix(felt, uLo, smoothstep(0.55, 1.05, k));
  // Fibre grain: two octaves, faded where a pixel covers many fibres (no shimmer).
  float fw = fwidth(xz.x) * 260.0;
  float grain = (tNoise(xz * 260.0) - 0.5) * (1.0 - smoothstep(0.4, 1.2, fw)) + (tNoise(xz * 70.0) - 0.5) * 0.6;
  felt *= 1.0 + grain * 0.09;
  // Embossed wordmark: just a shade lighter than the felt.
  felt = mix(felt, uHi * 1.6, tLogo(xz) * 0.6);
  // Printed brass betting line, anti-aliased on the stadium distance field.
  float d = length(vec2(max(abs(xz.x) - ${TABLE.half.toFixed(3)}, 0.0), xz.y)) - ${TABLE.radius.toFixed(3)};
  float aa = fwidth(d);
  float line = 1.0 - smoothstep(0.004, 0.004 + aa, abs(d - (${BET_LINE.toFixed(3)})));
  diffuseColor.rgb = mix(felt, uBrass * 0.85, line * 0.8);
}
`,
        normal_fragment_maps: `normal = tBump(-vViewPosition, normal, tFeltH(vTab.xz));`,
      },
    );
  };
  m.customProgramCacheKey = () => "table-felt";
  return m;
}

function railMaterial() {
  const m = new THREE.MeshPhysicalMaterial({
    color: PALETTE.rail,
    roughness: 0.85,
    clearcoat: 0.6,
    clearcoatRoughness: 0.16,
    envMapIntensity: 0.25,
  });
  const stitches = Math.round(RAIL_PERIMETER / 0.034);
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uThread: col(PALETTE.brassLo) });
    patch(
      shader,
      /* glsl */ `
uniform vec3 uThread;
const float STITCH_V = 0.42;
float tStitch(vec2 uv) {
  float across = abs(uv.y - STITCH_V);
  float w = fwidth(uv.y);
  float band = 1.0 - smoothstep(0.011, 0.011 + w, across);
  float dash = fract(uv.x * ${(stitches / RAIL_PERIMETER).toFixed(4)});
  return band * smoothstep(0.12, 0.2, dash) * (1.0 - smoothstep(0.7, 0.78, dash));
}
float tRailH() {
  vec3 p = vTab * 140.0;
  float pebble = tNoise(p.xz + p.y * 1.7) * 0.6 + tNoise(p.xz * 2.3 - p.y) * 0.4;
  float groove = 1.0 - smoothstep(0.0, 0.03, abs(vTabUv.y - STITCH_V));
  return pebble * 0.00025 - groove * 0.0012 + tStitch(vTabUv) * 0.0006;
}
`,
      {
        color_fragment: /* glsl */ `
// Fake occlusion: the padded crown catches the light, the feet tuck into shadow.
// pow() of a negative is NaN: MSAA can sample uv.y just outside 0–1, and bloom then smears it over the frame.
diffuseColor.rgb *= (0.6 + tNoise(vTab.xz * 140.0) * 0.14) * mix(0.35, 1.0, pow(max(sin(clamp(vTabUv.y, 0.0, 1.0) * 3.14159), 0.0), 0.7));
diffuseColor.rgb = mix(diffuseColor.rgb, uThread, tStitch(vTabUv) * 0.9);
`,
        roughnessmap_fragment: `roughnessFactor = mix(roughnessFactor, 0.45, tStitch(vTabUv));`,
        normal_fragment_maps: `normal = tBump(-vViewPosition, normal, tRailH());`,
      },
    );
  };
  m.customProgramCacheKey = () => "table-rail";
  return m;
}

function brassMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: PALETTE.brass, metalness: 0.55, roughness: 0.3, envMapIntensity: 1.6 });
  m.onBeforeCompile = (shader) => {
    patch(shader, "", {
      // Brushed along the rail: fine streaks across it, long along it.
      roughnessmap_fragment: `roughnessFactor *= 0.75 + tNoise(vec2(vTabUv.x * 30.0, vTabUv.y * 90.0)) * 0.5;`,
      color_fragment: `diffuseColor.rgb *= 0.92 + tNoise(vec2(vTabUv.x * 20.0, vTabUv.y * 140.0)) * 0.16;`,
    });
  };
  m.customProgramCacheKey = () => "table-brass";
  return m;
}

/** The wordmark as a soft single-channel mask (blurred, so the emboss has rounded edges). */
function logoTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = Math.round((1024 * LOGO.h) / LOGO.w);
  const t = new THREE.CanvasTexture(c);
  const draw = () => {
    const g = c.getContext("2d")!;
    g.fillStyle = "black";
    g.fillRect(0, 0, c.width, c.height);
    g.filter = "blur(2px)";
    g.fillStyle = "white";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `600 ${Math.round(c.height * 0.72)}px ${FONT.display}`;
    g.fillText(LOGO.text, c.width / 2, c.height / 2, c.width * 0.98);
    t.needsUpdate = true;
  };
  draw();
  document.fonts?.load(`600 40px "${FONT.displayFamily}"`).then(draw, () => {});
  return t;
}

export function Table() {
  const parts = useMemo(() => {
    const logo = logoTexture();
    return { geo: tableGeometries(), logo, felt: feltMaterial(logo), rail: railMaterial(), brass: brassMaterial(), base: new THREE.MeshStandardMaterial({ color: PALETTE.ink, roughness: 0.55 }) };
  }, []);
  useEffect(
    () => () => {
      for (const g of Object.values(parts.geo)) g.dispose();
      for (const m of [parts.felt, parts.rail, parts.brass, parts.base]) m.dispose();
      parts.logo.dispose();
    },
    [parts],
  );

  return (
    <group>
      <mesh geometry={parts.geo.felt} material={parts.felt} receiveShadow position={[0, -0.001, 0]} />
      <mesh geometry={parts.geo.rail} material={parts.rail} castShadow receiveShadow />
      <mesh geometry={parts.geo.brass} material={parts.brass} receiveShadow />
      <mesh geometry={parts.geo.base} material={parts.base} />
    </group>
  );
}
