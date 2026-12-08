// Floodlight Five — the ball: rolling physics, flight height and spin.
// One job: move the ball and report events (bounce) to the match.

import { PITCH } from './config.js';

const FRICTION = 0.42; // fraction of speed kept per second on the turf
const AIR_DRAG = 0.86;
const GRAVITY = 1500; // px/s^2 pulling a lifted ball back down
const RESTITUTION = 0.52;

export class Ball {
  constructor() {
    this.reset(PITCH.cx, PITCH.cy);
    this.radius = 11;
    this.owner = null; // player currently dribbling, or null when loose
    this.lastTouch = null;
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.z = 0; // height above the turf
    this.vz = 0;
    this.spin = 0;
    this.owner = null;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  // A struck ball: velocity toward (tx,ty) at `power` px/s, lifted by `lift` 0..1.
  strike(tx, ty, power, lift = 0) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy) || 1;
    this.vx = (dx / d) * power;
    this.vy = (dy / d) * power;
    this.vz = lift * power * 0.62;
    this.z = Math.max(this.z, 1);
    this.owner = null;
  }

  nudge(vx, vy) {
    this.vx += vx;
    this.vy += vy;
    this.owner = null;
  }

  // Returns 'bounce' when a lifted ball lands, else null.
  update(dt) {
    let event = null;
    if (this.owner) {
      // Dribbled: glued just ahead of the owner's feet.
      const o = this.owner;
      this.x = o.x + o.faceX * 17;
      this.y = o.y + o.faceY * 17;
      this.vx = o.vx;
      this.vy = o.vy;
      this.z = 0;
      this.vz = 0;
      return null;
    }
    const drag = this.z > 1 ? Math.pow(AIR_DRAG, dt) : Math.pow(FRICTION, dt);
    this.vx *= drag;
    this.vy *= drag;
    if (this.speed < 4) { this.vx = 0; this.vy = 0; }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.spin += this.speed * dt * 0.05;
    if (this.z > 0 || this.vz > 0) {
      this.vz -= GRAVITY * dt;
      this.z += this.vz * dt;
      if (this.z <= 0) {
        this.z = 0;
        if (Math.abs(this.vz) > 130) {
          this.vz = -this.vz * RESTITUTION;
          event = 'bounce';
        } else {
          this.vz = 0;
        }
      }
    }
    return event;
  }
}
