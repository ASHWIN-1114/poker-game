// P.1: compile every visible shader and upload every texture before the player sees a frame, so the
// first deal never hitches. Runs behind the loading veil (main.tsx), and again (quietly) when the
// table pieces mount on entering a room.
import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useUi } from "../state/ui";
import { cardAtlas } from "./table/cardAtlas";

/** The veil never waits longer than this, even if a browser is very slow to compile. */
const MAX_WAIT_MS = 6000;
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

export function Prewarm({ idle }: { idle: boolean }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let live = true;
    const done = () => live && !useUi.getState().sceneReady && useUi.getState().set({ sceneReady: true });
    const cap = setTimeout(done, MAX_WAIT_MS);
    void (async () => {
      // Both decks: the 4-colour switch in the menus then swaps instantly.
      const ui = useUi.getState();
      await Promise.all([cardAtlas(ui.fourColor), document.fonts?.ready]);
      await frame(); // the pieces that waited on the atlas mount their materials
      if (!live) return;
      await gl.compileAsync(scene, camera);
      const seen = new Set<THREE.Texture>();
      scene.traverse((o) => {
        const mats = (o as THREE.Mesh).material;
        for (const m of Array.isArray(mats) ? mats : mats ? [mats] : [])
          for (const v of Object.values(m)) if (v instanceof THREE.Texture && !seen.has(v)) seen.add(v), gl.initTexture(v);
      });
      // Two real frames (post-processing builds its targets on the first) before the veil lifts.
      await frame();
      await frame();
      done();
      void cardAtlas(!ui.fourColor);
    })().catch(done);
    return () => {
      live = false;
      clearTimeout(cap);
    };
  }, [idle, gl, scene, camera]);
  return null;
}
