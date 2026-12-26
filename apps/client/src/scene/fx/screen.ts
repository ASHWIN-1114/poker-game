// Where a point on the table is on the screen, and the screen shake; shared by the effects in this folder.
import * as THREE from "three";
import { useUi } from "../../state/ui";

const v = new THREE.Vector3();

/** World point → CSS pixels from the top left of the canvas (which fills the window). */
export function toScreen(p: THREE.Vector3, camera: THREE.Camera, size: { width: number; height: number }): [number, number] {
  v.copy(p).project(camera);
  return [((v.x + 1) / 2) * size.width, ((1 - v.y) / 2) * size.height];
}

/** Rattle the whole page once: hard when you are the target, softly for everyone else. */
export function shakeScreen(hard: boolean) {
  const { shake, reduceMotion } = useUi.getState();
  if (!shake || reduceMotion) return;
  const { classList } = document.body;
  classList.remove("shake", "shake-soft");
  void document.body.offsetWidth; // restart the animation if it is already running
  classList.add(hard ? "shake" : "shake-soft");
  setTimeout(() => classList.remove("shake", "shake-soft"), 500);
}
