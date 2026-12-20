import { config } from '../data/config.js';
import { palmOf } from '../tracking/gestures.js';

// Turns the camera in place. The player can never move, only look around.
// The input source is abstract: mouse drag now, fist-drag from hand tracking later.
export class LookControl {
  constructor(camera) {
    this.camera = camera;
    this.yaw = 0;
    this.pitch = 0;
    this.fistSide = null;
    this.fistLast = null;
    this.shake = { x: 0, y: 0, z: 0 }; // screen-shake offsets (radians), set every frame by the game
    this.camera.rotation.order = 'YXZ';
    this.apply();
  }

  // dx, dy are in pixels of drag, dragging "pulls the world" like a map.
  drag(dx, dy) {
    const s = config.camera.lookSensitivity;
    this.yaw += dx * s;
    this.pitch += dy * s;
    this.pitch = Math.max(config.camera.pitchMin, Math.min(config.camera.pitchMax, this.pitch));
    this.apply();
  }

  apply() {
    this.camera.rotation.set(this.pitch + this.shake.x, this.yaw + this.shake.y, this.shake.z);
  }

  // Fist-drag: while a fist is closed, moving it drags the world like a map.
  // The webcam image is not mirrored here, so a hand moving right on screen has a falling x:
  // we flip x so dragging right turns the view the same way as dragging the mouse right.
  // hands: tracker.hands, gestures: { Left, Right } GestureState. Returns true while turning.
  updateFromHands(hands, gestures) {
    const fisted = hands.filter((h) => gestures[h.side]?.state === 'fist');
    const hand = fisted.find((h) => h.side === this.fistSide) ?? fisted[0];
    if (!hand) { this.fistSide = null; this.fistLast = null; return false; }

    const p = palmOf(hand.points);
    if (hand.side !== this.fistSide || !this.fistLast) {
      this.fistSide = hand.side; // new grab: anchor here so the view never jumps
      this.fistLast = p;
      return true;
    }
    const g = config.camera.handTurnGain, dz = config.camera.handDeadzone;
    let dx = -(p.x - this.fistLast.x), dy = p.y - this.fistLast.y;
    if (Math.abs(dx) < dz) dx = 0;
    if (Math.abs(dy) < dz) dy = 0;
    if (dx || dy) {
      this.yaw += dx * g;
      this.pitch = Math.max(config.camera.pitchMin, Math.min(config.camera.pitchMax, this.pitch + dy * g));
      this.apply();
      this.fistLast = p;
    }
    return true;
  }

  // Mouse stand-in for the fist gesture.
  bindMouse(el) {
    let down = false, lx = 0, ly = 0;
    el.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; down = true; lx = e.clientX; ly = e.clientY; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointerup', () => { down = false; });
    el.addEventListener('pointermove', (e) => {
      if (!down) return;
      this.drag(e.clientX - lx, e.clientY - ly);
      lx = e.clientX; ly = e.clientY;
    });
  }
}
