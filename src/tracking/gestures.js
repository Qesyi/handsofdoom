import { config } from '../data/config.js';

// Landmark indices (MediaPipe hand model)
const WRIST = 0, THUMB_TIP = 4, INDEX_TIP = 8, MIDDLE_TIP = 12, RING_TIP = 16, PINKY_TIP = 20, MIDDLE_MCP = 9;
const FINGER_TIPS = [8, 12, 16, 20];
const INDEX_MCP = 5;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Raw (per-frame) measurements, all relative to hand size so distance from camera does not matter.
export function measure(points) {
  const size = dist(points[WRIST], points[MIDDLE_MCP]) || 1e-6;
  const reach = (i) => dist(points[i], points[WRIST]) / size; // how far a fingertip is from the wrist
  const pinchGap = dist(points[THUMB_TIP], points[INDEX_TIP]) / size;
  const curl = FINGER_TIPS.reduce((s, i) => s + reach(i), 0) / FINGER_TIPS.length;
  // middle/ring/pinky tips close to the wrist means those fingers are folded
  const otherCurl = [12, 16, 20].reduce((s, i) => s + reach(i), 0) / 3;
  return {
    pinchGap, curl, otherCurl,
    idx: reach(INDEX_TIP), mid: reach(MIDDLE_TIP), ring: reach(RING_TIP), pinky: reach(PINKY_TIP),
    tipGap: dist(points[INDEX_TIP], points[MIDDLE_TIP]) / size, // index and middle fingertips together?
    thumb: dist(points[THUMB_TIP], points[INDEX_MCP]) / size, // how far the thumb sticks out
  };
}

// The spell signs that are decided by which fingers are up. Each returns true if the pose matches.
// `on` picks the strict thresholds (entering) or the loose ones (already in that pose).
function matchSign(sign, m, on) {
  const s = config.gestures.signs;
  const up = (v) => v > (on ? s.extOn : s.extOff);
  const down = (v) => v < (on ? s.foldOn : s.foldOff);
  const out = m.thumb > (on ? s.thumbOn : s.thumbOff);
  switch (sign) {
    case 'bolt': return up(m.idx) && up(m.mid) && up(m.ring) && down(m.pinky) && m.pinchGap > 0.5; // three fingers up
    case 'call': return out && up(m.pinky) && down(m.idx) && down(m.mid) && down(m.ring); // thumb + pinky out
    case 'rock': return up(m.idx) && up(m.pinky) && down(m.mid) && down(m.ring); // index + pinky up
    default: return false;
  }
}

// One tracker per hand. Gives stable 'fist' | 'flame' | 'bolt' | 'call' | 'rock' | 'pinch' | 'open' with
// hysteresis and a hold delay, so the state does not flicker. They are mutually exclusive.
export class GestureState {
  constructor() {
    this.state = 'open';
    this._candidate = 'open';
    this._frames = 0;
    this.m = { pinchGap: 1, curl: 2, otherCurl: 2, idx: 2, mid: 2, ring: 2, pinky: 2, tipGap: 1, thumb: 1.2 };
    this.justReleasedPinch = false; // true for exactly one update when a pinch ends
  }

  update(points) {
    const g = config.gestures, f = g.flame;
    this.m = measure(points);
    const { pinchGap, curl, otherCurl, idx, mid, ring, pinky, tipGap } = this.m;
    const was = this.state;

    // finger-pattern signs are checked before the fist (a "call me" hand has a low average curl)
    const sign = ['bolt', 'call', 'rock'].find((n) => matchSign(n, this.m, was !== n)) ?? null;
    const isFist = !sign && (was === 'fist' ? curl < g.fistOff : curl < g.fistOn);
    // two fingers up and together, other two folded: the one-handed fire seal
    const isFlame = !isFist && !sign && (was === 'flame'
      ? idx > f.extOff && mid > f.extOff && ring < f.foldOff && pinky < f.foldOff && tipGap < f.togetherOff
      : idx > f.extOn && mid > f.extOn && ring < f.foldOn && pinky < f.foldOn && tipGap < f.togetherOn);
    const pinchOk = !isFist && !isFlame && !sign && otherCurl > g.fistOff; // other fingers must stay extended
    const isPinch = pinchOk && (was === 'pinch' ? pinchGap < g.pinchOff : pinchGap < g.pinchOn);
    const target = sign ?? (isFist ? 'fist' : isFlame ? 'flame' : isPinch ? 'pinch' : 'open');

    if (target === this._candidate) this._frames++;
    else { this._candidate = target; this._frames = 1; }

    this.justReleasedPinch = false;
    if (this._candidate !== this.state && this._frames >= g.minHoldFrames) {
      this.justReleasedPinch = this.state === 'pinch';
      this.state = this._candidate;
    }
    return this.state;
  }

  reset() { this.state = 'open'; this._candidate = 'open'; this._frames = 0; this.justReleasedPinch = false; }
}

// Fingertip position used as the "blade" point and the grab anchor.
export const tipOf = (points) => ({ x: (points[THUMB_TIP].x + points[INDEX_TIP].x) / 2, y: (points[THUMB_TIP].y + points[INDEX_TIP].y) / 2 });
export const palmOf = (points) => ({ x: (points[WRIST].x + points[MIDDLE_MCP].x) / 2, y: (points[WRIST].y + points[MIDDLE_MCP].y) / 2 });
// Where the flame points: between the tips of the two raised fingers.
export const flameTipOf = (points) => ({ x: (points[INDEX_TIP].x + points[MIDDLE_TIP].x) / 2, y: (points[INDEX_TIP].y + points[MIDDLE_TIP].y) / 2 });
// Where the lightning points: the tip of the middle finger (the centre of the three raised fingers).
export const boltTipOf = (points) => ({ x: points[MIDDLE_TIP].x, y: points[MIDDLE_TIP].y });
