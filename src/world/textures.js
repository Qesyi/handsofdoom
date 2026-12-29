import * as THREE from 'three';

// Small procedural textures drawn with a canvas, so there are no image files to load. They are drawn in light
// greys so the material colour tints them. Without a canvas (headless tests) every function returns null and
// materials simply stay plain-coloured.
const canvasOk = () => typeof document !== 'undefined' && typeof document.createElement === 'function';
const cache = new Map();
const rnd = (a, b) => a + Math.random() * (b - a);
const grey = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;

function make(name, size, draw) {
  if (!canvasOk()) return null;
  if (cache.has(name)) return cache.get(name);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext?.('2d');
  if (!x) return null;
  draw(x, size);
  const t = new THREE.CanvasTexture(c);
  t.name = name; // lets the Cinematic look find which material uses which texture
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  cache.set(name, t);
  return t;
}

const speckle = (x, s, n, lo, hi, a = 0.25) => { for (let i = 0; i < n; i++) { x.fillStyle = grey(rnd(lo, hi), a); x.fillRect(rnd(0, s), rnd(0, s), rnd(1, 3), rnd(1, 3)); } };

export const tex = {
  // window tile: frame + 2x3 panes. variant picks which panes are lit (only visible on the lit/emissive version)
  windows: (lit = false, variant = 0) => make(`win${lit ? 'L' : 'D'}${variant}`, 128, (x, s) => {
    x.fillStyle = lit ? '#000' : grey(235); x.fillRect(0, 0, s, s);
    const cols = 2, rows = 3, pw = (s - 20) / cols, ph = (s - 20) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const on = ((c * 7 + r * 3 + variant * 5) % 4) < 2;
      if (lit) x.fillStyle = on ? `rgb(255,${190 + ((r * 13 + c * 29 + variant * 11) % 50)},110)` : '#000';
      else x.fillStyle = on ? grey(170) : grey(120);
      x.fillRect(10 + c * pw + 4, 10 + r * ph + 4, pw - 8, ph - 8);
    }
  }),
  brick: () => make('brick', 128, (x, s) => {
    x.fillStyle = grey(215); x.fillRect(0, 0, s, s);
    const bh = s / 8, bw = s / 4;
    for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) {
      x.fillStyle = grey(rnd(150, 235));
      x.fillRect(c * bw + (r % 2) * (bw / 2) + 2, r * bh + 2, bw - 4, bh - 4);
    }
    speckle(x, s, 160, 100, 200);
  }),
  concrete: () => make('concrete', 128, (x, s) => {
    x.fillStyle = grey(200); x.fillRect(0, 0, s, s);
    speckle(x, s, 500, 140, 240, 0.3);
    x.strokeStyle = grey(150, 0.7); x.lineWidth = 2; x.strokeRect(1, 1, s - 2, s - 2);
  }),
  shingle: () => make('shingle', 128, (x, s) => {
    x.fillStyle = grey(170); x.fillRect(0, 0, s, s);
    const n = 8, h = s / n, w = s / 6;
    for (let r = 0; r < n; r++) for (let c = -1; c < 7; c++) {
      x.fillStyle = grey(rnd(150, 235));
      x.beginPath(); x.arc(c * w + (r % 2) * w / 2 + w / 2, r * h + h * 0.55, w * 0.62, 0, Math.PI); x.fill();
      x.strokeStyle = grey(90, 0.5); x.stroke();
    }
  }),
  planks: () => make('planks', 128, (x, s) => {
    for (let i = 0; i < 8; i++) { x.fillStyle = grey(rnd(185, 240)); x.fillRect(0, (i * s) / 8, s, s / 8); x.fillStyle = grey(90, 0.6); x.fillRect(0, (i * s) / 8, s, 2); }
    for (let i = 0; i < 90; i++) { x.fillStyle = grey(rnd(120, 190), 0.25); x.fillRect(rnd(0, s), rnd(0, s), rnd(10, 40), 1); }
  }),
  stone: () => make('stone', 128, (x, s) => {
    x.fillStyle = grey(120); x.fillRect(0, 0, s, s);
    for (let i = 0; i < 20; i++) { x.fillStyle = grey(rnd(150, 235)); const w = rnd(24, 44), h = rnd(18, 32); x.fillRect(rnd(0, s - w), rnd(0, s - h), w, h); }
    speckle(x, s, 200, 90, 220, 0.3);
  }),
  snow: () => make('snow', 128, (x, s) => {
    x.fillStyle = grey(240); x.fillRect(0, 0, s, s);
    speckle(x, s, 700, 200, 255, 0.5); speckle(x, s, 120, 190, 215, 0.4);
  }),
  asphalt: () => make('asphalt', 128, (x, s) => {
    x.fillStyle = grey(190); x.fillRect(0, 0, s, s);
    speckle(x, s, 1200, 120, 250, 0.35);
    x.strokeStyle = grey(110, 0.5); x.beginPath(); x.moveTo(rnd(0, s), 0); x.lineTo(rnd(0, s), s); x.stroke();
  }),
  paving: () => make('paving', 128, (x, s) => {
    x.fillStyle = grey(150); x.fillRect(0, 0, s, s);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { x.fillStyle = grey(rnd(200, 245)); x.fillRect(c * s / 4 + 2, r * s / 4 + 2, s / 4 - 4, s / 4 - 4); }
  }),
  metal: () => make('metal', 64, (x, s) => {
    x.fillStyle = grey(215); x.fillRect(0, 0, s, s);
    for (let i = 0; i < 6; i++) { x.fillStyle = grey(rnd(160, 235), 0.5); x.fillRect(0, (i * s) / 6, s, s / 12); }
  }),
};

// A copy of a texture with its own tiling (for big surfaces such as the ground)
export function tiled(t, repeat) {
  if (!t) return null;
  const c = t.clone();
  c.needsUpdate = true;
  c.repeat.set(repeat, repeat);
  return c;
}
