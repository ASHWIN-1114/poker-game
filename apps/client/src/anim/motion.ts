// Tiny allocation-free tween for objects that hop from one resting place to another
// (cards, chips, the dealer button): arc up, land with a little overshoot.
import * as THREE from "three";

export const easeOutBack = (t: number, s = 1.4) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

export interface MoveOpts {
  dur?: number;
  arc?: number;
  delay?: number;
  overshoot?: number;
}

export class Mover {
  readonly pos = new THREE.Vector3();
  readonly quat = new THREE.Quaternion();
  scale = 0;
  private fromPos = new THREE.Vector3();
  private fromQuat = new THREE.Quaternion();
  private fromScale = 0;
  readonly toPos = new THREE.Vector3();
  readonly toQuat = new THREE.Quaternion();
  toScale = 0;
  private start = 0;
  private dur = 0;
  private arc = 0;
  private overshoot = 1.2;
  private placed = false;
  moving = false;

  /** Start moving to a new resting place (no-op if that is already the target). */
  moveTo(pos: THREE.Vector3, quat: THREE.Quaternion, scale: number, now: number, o: MoveOpts = {}) {
    if (this.placed && this.toPos.distanceToSquared(pos) < 1e-8 && Math.abs(this.toQuat.dot(quat)) > 0.99999 && this.toScale === scale) return;
    if (!this.placed) {
      this.pos.copy(pos);
      this.quat.copy(quat);
      this.scale = scale;
      this.placed = true;
    }
    this.fromPos.copy(this.pos);
    this.fromQuat.copy(this.quat);
    this.fromScale = this.scale;
    this.toPos.copy(pos);
    this.toQuat.copy(quat);
    this.toScale = scale;
    this.start = now + (o.delay ?? 0);
    this.dur = o.dur ?? 0.35;
    this.arc = o.arc ?? 0.06;
    this.overshoot = o.overshoot ?? 1.2;
    this.moving = true;
  }

  /** Jump straight to a place without animating. */
  snap(pos: THREE.Vector3, quat: THREE.Quaternion, scale: number) {
    this.pos.copy(pos);
    this.quat.copy(quat);
    this.scale = scale;
    this.toPos.copy(pos);
    this.toQuat.copy(quat);
    this.toScale = scale;
    this.placed = true;
    this.moving = false;
  }

  /** Returns true while still moving. */
  update(now: number) {
    if (!this.moving) return false;
    if (now < this.start) return true;
    const t = Math.min(1, (now - this.start) / this.dur);
    const k = easeOutBack(t, this.overshoot);
    this.pos.lerpVectors(this.fromPos, this.toPos, k);
    this.pos.y += Math.sin(Math.PI * Math.min(1, t * 1.1)) * this.arc;
    this.quat.slerpQuaternions(this.fromQuat, this.toQuat, easeInOut(t));
    this.scale = this.fromScale + (this.toScale - this.fromScale) * easeOut(t);
    if (t >= 1) {
      this.pos.copy(this.toPos);
      this.quat.copy(this.toQuat);
      this.scale = this.toScale;
      this.moving = false;
    }
    return true;
  }
}
