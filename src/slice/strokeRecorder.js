import { config } from '../data/config.js';

// Records the blade path in screen space. Coordinates are fractions of the viewport (0..1),
// x left->right, y top->bottom. Pure data: no drawing, no DOM, easy to test.
export class StrokeRecorder {
  constructor() {
    this.points = [];
    this.active = false;
  }

  begin(x, y) {
    this.points = [{ x, y }];
    this.active = true;
  }

  add(x, y) {
    if (!this.active) return;
    const last = this.points[this.points.length - 1];
    if (Math.hypot(x - last.x, y - last.y) < config.slice.minPointDist) return;
    this.points.push({ x, y });
  }

  // Finish: returns the stroke (array of points) or null if it was too short to count.
  end() {
    const pts = this.points;
    this.active = false;
    this.points = [];
    return pts.length >= config.slice.minPoints ? pts : null;
  }

  cancel() {
    this.active = false;
    this.points = [];
  }
}

// Maps a hand point from webcam image space to screen space: mirror x and stretch the
// comfortable middle of the camera view over the whole screen.
export function handToScreen(p) {
  const [lo, hi] = config.slice.handRange;
  const k = (v) => Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return { x: k(1 - p.x), y: k(p.y) };
}
