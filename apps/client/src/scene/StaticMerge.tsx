// Merges a static subtree into one mesh per distinct material, to keep draw calls low.
// The authored meshes stay in the React tree (hidden), so the scene is still easy to edit.
import { useLayoutEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

function materialKey(m: THREE.Material) {
  const s = m as THREE.MeshStandardMaterial & THREE.MeshPhysicalMaterial & THREE.MeshBasicMaterial;
  return [
    m.type,
    s.color?.getHexString(),
    s.map?.uuid,
    s.normalMap?.uuid,
    s.roughnessMap?.uuid,
    s.roughness,
    s.metalness,
    s.emissive?.getHexString(),
    s.emissiveIntensity,
    s.clearcoat,
    m.transparent,
    m.opacity,
    m.side,
    m.toneMapped,
  ].join("|");
}

export function StaticMerge({ children }: { children: ReactNode }) {
  const source = useRef<THREE.Group>(null!);
  const merged = useRef<THREE.Group>(null!);

  useLayoutEffect(() => {
    const root = source.current;
    root.updateWorldMatrix(true, true);
    const inverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const buckets = new Map<string, { material: THREE.Material; geos: THREE.BufferGeometry[]; shadow: boolean; receive: boolean }>();
    const hidden: THREE.Mesh[] = [];
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      const key = materialKey(mesh.material);
      let b = buckets.get(key);
      if (!b) buckets.set(key, (b = { material: mesh.material, geos: [], shadow: false, receive: false }));
      let g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name);
      if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.clearGroups();
      g = g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld));
      b.geos.push(g);
      b.shadow ||= mesh.castShadow;
      b.receive ||= mesh.receiveShadow;
      hidden.push(mesh);
    });
    const out: THREE.Mesh[] = [];
    for (const b of buckets.values()) {
      const geo = mergeGeometries(b.geos, false);
      for (const g of b.geos) g.dispose();
      if (!geo) continue;
      const m = new THREE.Mesh(geo, b.material);
      m.castShadow = b.shadow;
      m.receiveShadow = b.receive;
      out.push(m);
    }
    for (const m of hidden) m.visible = false;
    merged.current.add(...out);
    return () => {
      for (const m of out) {
        merged.current?.remove(m);
        m.geometry.dispose();
      }
      for (const m of hidden) m.visible = true;
    };
  }, []);

  return (
    <>
      <group ref={source}>{children}</group>
      <group ref={merged} />
    </>
  );
}
