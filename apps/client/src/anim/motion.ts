// Tiny allocation-free tween for objects that hop from one resting place to another
// (cards, chips, the dealer button): arc up, land with a little overshoot.
import * as THREE from "three";
import { dealSpin, flipSquash, flipTurn, tossHeight } from "./cardMotion";
import { tumbleAngle } from "./actionMotion";

export const easeOutBack = (t: number, s = 1.4) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

export interface MoveOpts {
  dur?: number;
  arc?: number;
  delay?: number;
  overshoot?: number;
  /** Full turns of extra yaw to unwind on the way (a dealt card spinning off the deck). */
  spin?: number;
  /**
   * Turn over with the flip curve (wind-up, snap, overshoot, squash) when the move takes the
   * object's local +z from facing up to facing down or back, end over end around its local x axis.
   * The value is the object's half length along y, so it lifts just enough to clear the felt on its end.
   */
  flipRadius?: number;
  /** Share of the move at which the toss touches down (default: just before the end). */
  land?: number;
  /** Toss shape: < 1 peaks early and skims down, > 1 peaks late and slams down (default 0.75). */
  shape?: number;
  /** Full turns end over end (local x) in the air, done at touchdown (a tossed chip). */
  tumble?: number;
  /** Wobble (radians) after touchdown that settles to flat. */
  wobble?: number;
  /** Half size along the tumble, so a tumbling or wobbling object lifts clear of the felt. */
  tumbleRadius?: number;
  /** Hold the size until this share of the move, then scale (folded cards vanish only once they've landed). */
  scaleFrom?: number;
}

const Z = new THREE.Vector3();
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const HALF_TURN_X = new THREE.Quaternion(1, 0, 0, 0);
const sq = new THREE.Quaternion();
const facingUp = (q: THREE.Quaternion) => Z.set(0, 0, 1).applyQuaternion(q).y;

export class Mover {
  readonly pos = new THREE.Vector3();
  readonly quat = new THREE.Quaternion();
  scale = 0;
  /** Squash and stretch on the local x and y axes (1 = none) while flipping; card meshes multiply them in. */
  sx = 1;
  sy = 1;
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
  private spin = 0;
  private flipR = 0;
  private flipping = false;
  private land = 1 / 1.12;
  private shape = 0.75;
  private tumble = 0;
  private wobble = 0;
  private tumbleR = 0;
  private scaleFrom = 0;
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
    this.spin = o.spin ?? 0;
    this.flipR = o.flipRadius ?? 0;
    this.land = o.land ?? 1 / 1.12;
    this.shape = o.shape ?? 0.75;
    this.tumble = o.tumble ?? 0;
    this.wobble = o.wobble ?? 0;
    this.tumbleR = o.tumbleRadius ?? 0;
    this.scaleFrom = o.scaleFrom ?? 0;
    this.flipping = o.flipRadius !== undefined && facingUp(this.fromQuat) * facingUp(this.toQuat) < 0;
    // Flip about the end orientation: start from it turned a half turn back, so the slerp below only
    // carries the small leftover (yaw, tilt) and the flip itself has a fixed axis and direction.
    if (this.flipping) this.fromQuat.multiply(HALF_TURN_X);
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
    this.flipping = false;
    this.sx = this.sy = 1;
  }

  /** Returns true while still moving. */
  update(now: number) {
    if (!this.moving) return false;
    if (now < this.start) return true;
    const t = Math.min(1, (now - this.start) / this.dur);
    const k = easeOutBack(t, this.overshoot);
    this.pos.lerpVectors(this.fromPos, this.toPos, k);
    this.pos.y += tossHeight(t, this.land, this.shape) * this.arc;
    this.quat.slerpQuaternions(this.fromQuat, this.toQuat, easeInOut(t));
    if (this.flipping) {
      const turn = flipTurn(t);
      const a = (1 - turn) * Math.PI;
      this.quat.multiply(sq.setFromAxisAngle(X_AXIS, a));
      this.pos.y += Math.abs(Math.sin(a)) * this.flipR * this.scale;
      // End over end, so the squash is along the length: short on wind-up and landing, long mid-snap.
      this.sy = flipSquash(t);
      this.sx = 1 / this.sy;
    }
    if (this.tumble || this.wobble) {
      const a = tumbleAngle(t, this.land, this.tumble, this.wobble);
      this.quat.multiply(sq.setFromAxisAngle(X_AXIS, a));
      this.pos.y += Math.abs(Math.sin(a)) * this.tumbleR * this.scale;
    }
    if (this.spin) this.quat.premultiply(sq.setFromAxisAngle(Y_AXIS, dealSpin(t, this.spin)));
    const ts = this.scaleFrom > 0 ? Math.max(0, (t - this.scaleFrom) / (1 - this.scaleFrom)) : t;
    this.scale = this.fromScale + (this.toScale - this.fromScale) * easeOut(ts);
    if (t >= 1) {
      this.pos.copy(this.toPos);
      this.quat.copy(this.toQuat);
      this.scale = this.toScale;
      this.moving = false;
      this.flipping = false;
      this.sx = this.sy = 1;
    }
    return true;
  }
}
