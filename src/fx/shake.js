import { config } from '../data/config.js';

// "Trauma" screen shake: events add trauma (0..1), it fades out, and the wobble grows with trauma squared,
// so small hits barely tremble and big collapses really rattle the camera.
export class Shake {
  constructor() { this.trauma = 0; this.t = 0; }
  add(amount) { this.trauma = Math.min(1, this.trauma + amount); }
  clear() { this.trauma = 0; }
  // Returns { x, y, z } rotation offsets in radians.
  update(dt) {
    const c = config.fx.shake;
    this.t += dt;
    this.trauma = Math.max(0, this.trauma - c.decay * dt);
    const a = this.trauma * this.trauma * c.maxAngle;
    const n = (f, o) => Math.sin(this.t * f + o) + 0.5 * Math.sin(this.t * f * 2.3 + o * 1.7);
    return { x: a * n(41, 0.3), y: a * n(37, 1.9), z: a * 0.6 * n(29, 4.1) };
  }
}
