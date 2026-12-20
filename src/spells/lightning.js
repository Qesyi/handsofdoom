import * as THREE from 'three';
import { config } from '../data/config.js';
import { pickTarget } from './aim.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const MAX_SEG = 700; // camera-facing quads available for all bolts together

// A jagged line from a to b by repeatedly nudging the midpoint sideways. Returns an array of Vector3.
function jagged(a, b, detail, jitter) {
  let pts = [a.clone(), b.clone()];
  let j = jitter;
  for (let i = 0; i < detail; i++) {
    const next = [pts[0]];
    for (let k = 0; k < pts.length - 1; k++) {
      const m = pts[k].clone().add(pts[k + 1]).multiplyScalar(0.5);
      m.x += rnd(-j, j); m.z += rnd(-j, j); m.y += rnd(-j, j) * 0.3;
      next.push(m, pts[k + 1]);
    }
    pts = next;
    j *= 0.55;
  }
  return pts;
}

// Lightning spell. While `aim` is set it strikes every `interval` seconds: a bolt drops from the sky onto the
// point you aim at, breaks loose the pieces around the impact (and may set them alight), then jumps to a few
// other nearby objects. Bolts are drawn as camera-facing ribbons (a wide faint glow plus a white core).
export class Lightning {
  constructor(scene, camera) {
    this.camera = camera;
    this.scene = scene;
    this.aim = null;
    this.timer = 0;
    this.bolts = []; // { lines: [Vector3[]], age, life, width }
    this.flash = 0; // 0..1 full-screen flash, read by the game
    this.onStrike = null; // (strength) => void for sound
    this.fire = null; this.destruction = null; this.heightAt = null;
    this.light = new THREE.PointLight(0xaec8ff, 0, 60, 1.4);
    scene.add(this.light);
    this.layers = [this._makeMesh(0x6f8dff, 0.45, 1.0), this._makeMesh(0xffffff, 1, 0.26)]; // wide blue glow, thin white core
  }

  _makeMesh(color, opacity, widthScale) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_SEG * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const index = new Uint16Array(MAX_SEG * 6);
    for (let i = 0; i < MAX_SEG; i++) index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    geo.setDrawRange(0, 0);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, toneMapped: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 8;
    this.scene.add(mesh);
    return { mesh, geo, mat, widthScale, baseOpacity: opacity };
  }

  bind(destruction, heightAt, fire) {
    this.reset();
    this.destruction = destruction; this.heightAt = heightAt; this.fire = fire;
  }
  reset() {
    this.bolts.length = 0; this.aim = null; this.timer = 0; this.flash = 0; this.light.intensity = 0;
    for (const l of this.layers) l.geo.setDrawRange(0, 0);
  }
  setAim(a) { this.aim = a; }
  get active() { return !!this.aim; }

  update(dt) {
    this.flash = Math.max(0, this.flash - dt * 3.2);
    this.timer -= dt;
    if (this.aim && this.destruction) {
      if (this.timer <= 0) { this.timer = config.lightning.interval; this._strike(); }
    } else this.timer = Math.min(this.timer, 0); // a fresh sign strikes at once
    for (const b of this.bolts) b.age += dt;
    this.bolts = this.bolts.filter((b) => b.age < b.life);
    this.light.intensity = Math.max(0, this.light.intensity - dt * 160);
    this._draw();
  }

  _strike() {
    const c = config.lightning;
    const tgt = pickTarget(this.camera, this.aim, this.destruction, this.heightAt, { reach: c.reach, coneTan: c.coneTan });
    if (!tgt.hit) return; // pointing at the sky: nothing to strike
    const p = tgt.point;
    // aim the bolt at the thing itself when a piece was hit (it may sit above the ground)
    if (tgt.chunk) p.copy(tgt.chunk.state === 'fixed' ? tgt.chunk.worldCenter : tgt.chunk.mesh.position);
    const top = new THREE.Vector3(p.x + rnd(-8, 8), p.y + c.skyHeight, p.z + rnd(-8, 8));
    const lines = [jagged(top, p, 6, 5)];
    // side branches off the main bolt
    const main = lines[0];
    for (let i = 0; i < 4; i++) {
      const s = main[Math.floor(rnd(main.length * 0.25, main.length * 0.85))];
      lines.push(jagged(s, new THREE.Vector3(s.x + rnd(-14, 14), s.y - rnd(8, 22), s.z + rnd(-14, 14)), 4, 2.5));
    }
    const hits = this._damage(p, lines);
    this.bolts.push({ lines, age: 0, life: c.boltLife, width: 0.012 });
    this.flash = Math.min(1, this.flash + c.flash);
    this.light.position.set(p.x, p.y + 4, p.z);
    this.light.intensity = 160;
    this.onStrike?.(hits);
  }

  // Breaks things around the impact and at a few arc targets; returns how many pieces broke.
  _damage(p, lines) {
    const c = config.lightning, d = this.destruction;
    const R1 = c.strikeRadius, R2 = c.splashRadius;
    const chunks = [];
    const near = (pt, r, chance) => {
      const out = [];
      for (const s of d.structures) {
        if (s.growing) continue;
        for (const ch of s.chunks) {
          if (ch.state !== 'fixed' || chunks.includes(ch)) continue;
          const dx = ch.worldCenter.x - pt.x, dy = ch.worldCenter.y - pt.y, dz = ch.worldCenter.z - pt.z;
          const dist = Math.hypot(dx, dy, dz) - ch.worldRadius * 0.5;
          if (dist < r && (dist < R1 * (r / R2) || Math.random() < chance)) out.push(ch);
        }
      }
      return out;
    };
    chunks.push(...near(p, R2, c.splashChance));
    // arcs: the nearest other objects (not the one just hit), up to c.arcs
    const here = new Set(chunks.map((ch) => ch.structure));
    const cand = [];
    for (const s of d.structures) {
      if (s.growing || here.has(s)) continue;
      let best = null, bd = Infinity;
      for (const ch of s.chunks) {
        if (ch.state !== 'fixed') continue;
        const dist = ch.worldCenter.distanceTo(p);
        if (dist < bd) { bd = dist; best = ch; }
      }
      if (best && bd < c.arcRange) cand.push({ s, best, bd });
    }
    cand.sort((a, b) => a.bd - b.bd);
    for (const { best } of cand.slice(0, c.arcs)) {
      const end = best.worldCenter.clone();
      lines.push(jagged(p.clone().setY(p.y + 1), end, 4, 1.2));
      chunks.push(...near(end, c.arcRadius * 1.6, 0.35));
    }
    if (this.fire) {
      this.fire.ignitePoint(p.x, p.y, p.z, c.igniteRadius, c.igniteChance);
    }
    const r = d.shatter(chunks, p, this.camera, { speed: c.blast.speed, up: [c.blast.up * 0.6, c.blast.up * 1.4] });
    document.dispatchEvent(new CustomEvent('spellshake', { detail: c.shake }));
    return r.count;
  }

  _draw() {
    const cam = this.camera;
    const camPos = cam.getWorldPosition(new THREE.Vector3());
    const dir = new THREE.Vector3(), side = new THREE.Vector3(), view = new THREE.Vector3();
    for (const L of this.layers) {
      const pos = L.geo.attributes.position.array;
      let q = 0;
      for (const b of this.bolts) {
        const k = b.age / b.life;
        const flick = k < 0.5 ? 1 : 0.5 + 0.5 * Math.sin(b.age * 90); // quick strobe, then fade
        const fade = (1 - k) * flick;
        for (const line of b.lines) {
          const w0 = b.width * L.widthScale * (line === b.lines[0] ? 1 : 0.55) * (0.4 + fade);
          for (let i = 0; i < line.length - 1 && q < MAX_SEG; i++, q++) {
            const a = line[i], c = line[i + 1];
            dir.subVectors(c, a);
            view.subVectors(a, camPos);
            side.crossVectors(dir, view).normalize();
            const wa = w0 * Math.max(3, view.length()), wc = w0 * Math.max(3, c.distanceTo(camPos));
            const o = q * 12;
            pos[o] = a.x - side.x * wa; pos[o + 1] = a.y - side.y * wa; pos[o + 2] = a.z - side.z * wa;
            pos[o + 3] = a.x + side.x * wa; pos[o + 4] = a.y + side.y * wa; pos[o + 5] = a.z + side.z * wa;
            pos[o + 6] = c.x - side.x * wc; pos[o + 7] = c.y - side.y * wc; pos[o + 8] = c.z - side.z * wc;
            pos[o + 9] = c.x + side.x * wc; pos[o + 10] = c.y + side.y * wc; pos[o + 11] = c.z + side.z * wc;
          }
        }
      }
      L.geo.attributes.position.needsUpdate = true;
      L.geo.setDrawRange(0, q * 6);
      const newest = this.bolts[this.bolts.length - 1];
      L.mat.opacity = newest ? L.baseOpacity * Math.min(1, 1.3 - newest.age / newest.life) : 0;
    }
  }

  dispose() {
    this.reset();
    for (const L of this.layers) { L.mesh.removeFromParent(); L.geo.dispose(); L.mat.dispose(); }
    this.light.removeFromParent();
  }
}
