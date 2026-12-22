// The card table: textured felt with a lit centre and printed betting line, a puffy leather rail,
// brass trim, a clear-coated walnut edge and a pedestal base.
import { useMemo } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { TABLE } from "../../layout/layout";
import { FONT, PALETTE, rgba } from "../theme";

export function stadiumShape(r: number, half = TABLE.half) {
  const s = new THREE.Shape();
  s.moveTo(-half, -r);
  s.lineTo(half, -r);
  s.absarc(half, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(-half, r);
  s.absarc(-half, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  return s;
}

function ringShape(outer: number, inner: number, half = TABLE.half) {
  const s = stadiumShape(outer, half);
  const hole = new THREE.Path(stadiumShape(inner, half).getPoints(64).reverse());
  s.holes.push(hole);
  return s;
}

/** Ring extruded upward (rotated so the shape lies in XZ and depth goes +y). */
function ringGeometry(outer: number, inner: number, depth: number, bevel: number, half = TABLE.half) {
  const g = new THREE.ExtrudeGeometry(ringShape(outer, inner, half), {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.9,
    bevelSegments: 6,
    curveSegments: 48,
  });
  g.rotateX(-Math.PI / 2);
  return g;
}

function feltTexture() {
  const W = 2048;
  const H = Math.round((W * TABLE.radius * 2) / (2 * (TABLE.half + TABLE.radius)));
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(W / 2, H / 2, H * 0.1, W / 2, H / 2, W * 0.55);
  grad.addColorStop(0, PALETTE.feltHi);
  grad.addColorStop(0.55, PALETTE.felt);
  grad.addColorStop(1, PALETTE.feltLo);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const scale = W / (2 * (TABLE.half + TABLE.radius));
  // Betting line: a thin stadium inside the rail.
  const line = (r: number, width: number, color: string) => {
    const L = TABLE.half * scale;
    const R = r * scale;
    g.beginPath();
    g.moveTo(W / 2 - L, H / 2 - R);
    g.lineTo(W / 2 + L, H / 2 - R);
    g.arc(W / 2 + L, H / 2, R, -Math.PI / 2, Math.PI / 2);
    g.lineTo(W / 2 - L, H / 2 + R);
    g.arc(W / 2 - L, H / 2, R, Math.PI / 2, (3 * Math.PI) / 2);
    g.closePath();
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
  };
  line(TABLE.radius - 0.31, 5, rgba(PALETTE.brass, 0.55));
  line(TABLE.radius - 0.33, 2, rgba(PALETTE.brass, 0.35));
  // Room name printed faintly on the far side of the felt.
  g.fillStyle = rgba(PALETTE.ivory, 0.12);
  g.textAlign = "center";
  g.font = `600 ${Math.round(scale * 0.085)}px ${FONT.display}`;
  g.fillText("THE  VELVET  ROOM", W / 2, H / 2 - scale * 0.42);
  // Fine fabric noise so the felt never looks like flat paint.
  const img = g.getImageData(0, 0, W, H);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 7;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function Table() {
  const [feltNor, feltRough, leatherNor, leatherRough, walnut, walnutNor, walnutRough] = useTexture([
    "/assets/tex/velour_velvet_nor.jpg",
    "/assets/tex/velour_velvet_rough.jpg",
    "/assets/tex/leather_red_02_nor.jpg",
    "/assets/tex/leather_red_02_rough.jpg",
    "/assets/tex/american_walnut_veneer_diffuse.jpg",
    "/assets/tex/american_walnut_veneer_nor.jpg",
    "/assets/tex/american_walnut_veneer_rough.jpg",
  ]);

  const parts = useMemo(() => {
    for (const t of [feltNor, feltRough]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(5, 3);
    }
    for (const t of [leatherNor, leatherRough]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(1.6, 1.6);
    }
    for (const t of [walnut, walnutNor, walnutRough]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(0.7, 0.7);
    }
    walnut.colorSpace = THREE.SRGBColorSpace;

    // Felt: shape geometry with UVs normalised to the table's bounding box.
    const felt = new THREE.ShapeGeometry(stadiumShape(TABLE.radius + 0.01), 64);
    const pos = felt.attributes.position;
    const uv = felt.attributes.uv;
    const W = 2 * (TABLE.half + TABLE.radius + 0.01);
    const D = 2 * (TABLE.radius + 0.01);
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / W + 0.5, pos.getY(i) / D + 0.5);
    felt.rotateX(-Math.PI / 2);

    const R = TABLE.radius;
    return {
      felt,
      feltMap: feltTexture(),
      rail: ringGeometry(R + TABLE.rail - 0.03, R + 0.03, TABLE.railHeight - 0.04, 0.035),
      trim: ringGeometry(R + 0.03, R - 0.002, 0.012, 0.004),
      edge: ringGeometry(R + TABLE.rail + 0.03, R + TABLE.rail - 0.06, 0.06, 0.012),
      apron: ringGeometry(R + TABLE.rail + 0.02, R - 0.2, 0.22, 0.01),
    };
  }, [feltNor, feltRough, leatherNor, leatherRough, walnut, walnutNor, walnutRough]);

  return (
    <group>
      <mesh geometry={parts.felt} receiveShadow position={[0, -0.001, 0]}>
        <meshStandardMaterial map={parts.feltMap} normalMap={feltNor} normalScale={new THREE.Vector2(0.35, 0.35)} roughnessMap={feltRough} roughness={1} />
      </mesh>
      <mesh geometry={parts.rail} castShadow receiveShadow position={[0, 0.02, 0]}>
        <meshPhysicalMaterial
          color={PALETTE.rail}
          normalMap={leatherNor}
          roughnessMap={leatherRough}
          roughness={0.75}
          clearcoat={0.25}
          clearcoatRoughness={0.5}
          sheen={0.4}
          sheenColor={PALETTE.railHi}
        />
      </mesh>
      <mesh geometry={parts.trim} receiveShadow position={[0, -0.002, 0]}>
        <meshStandardMaterial color={PALETTE.brass} metalness={1} roughness={0.35} />
      </mesh>
      <mesh geometry={parts.edge} castShadow receiveShadow position={[0, -0.05, 0]}>
        <meshPhysicalMaterial map={walnut} normalMap={walnutNor} roughnessMap={walnutRough} clearcoat={0.8} clearcoatRoughness={0.15} color={PALETTE.railHi} />
      </mesh>
      <mesh geometry={parts.apron} castShadow position={[0, -0.28, 0]}>
        <meshStandardMaterial map={walnut} color={PALETTE.rail} roughness={0.7} />
      </mesh>
      {/* Pedestal base */}
      {[-0.55, 0.55].map((x) => (
        <group key={x} position={[x, -0.52, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.09, 0.14, 0.48, 24]} />
            <meshStandardMaterial map={walnut} color={PALETTE.ink2} roughness={0.6} />
          </mesh>
          <mesh position={[0, -0.235, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.34, 0.38, 0.05, 32]} />
            <meshStandardMaterial map={walnut} color={PALETTE.ink} roughness={0.6} />
          </mesh>
          <mesh position={[0, -0.2, 0]}>
            <torusGeometry args={[0.34, 0.012, 8, 48]} />
            <meshStandardMaterial color={PALETTE.brass} metalness={1} roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
