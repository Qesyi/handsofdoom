import * as THREE from 'three';
import { config } from '../data/config.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const DUST = new THREE.Color(0xb8a98a);

// Earthquake spell. A shockwave runs out from the player across the ground. Every object it passes has a
// chance (hitChance) to be wrecked: a big share of its pieces (more of the low ones) break loose and jump,
// and what is left unsupported topples. Loose rubble nearby is thrown up too. Damage is applied in short
// passes (config tick) so the score popup, sound and shake stay readable instead of firing 100 times a frame.
export class Earthquake {
  constructor(camera) {
    this.camera = camera;
    this.destruction = null; this.heightAt = null; this.dust = null;
    this.running = false;
    this.cool = 0; // seconds until it can be cast again
    this.t = 0; this.r = 0; this.prev = 0; this.tickT = 0;
    this.plan = null; // structure -> hit?
    this.capT = 0;
    this.onStart = null; // () => void for sound
    this.shake = null; // (amount) => void
  }

  bind(destruction, heightAt, dust) {
    this.reset();
    this.destruction = destruction; this.heightAt = heightAt; this.dust = dust;
  }
  reset() { this.running = false; this.cool = 0; this.capT = 0; this.plan = null; }
  get ready() { return !this.running && this.cool <= 0; }
  // 0 (just cast) .. 1 (ready again), for the HUD
  get charge() { return this.running ? 0 : 1 - Math.max(0, this.cool) / config.earthquake.cooldown; }

  trigger() {
    if (!this.ready || !this.destruction) return false;
    const q = config.earthquake;
    this.running = true;
    this.t = 0; this.r = 0; this.prev = 0; this.tickT = 0;
    this.origin = this.camera.getWorldPosition(new THREE.Vector3());
    this.plan = new Map();
    for (const s of this.destruction.structures) this.plan.set(s, Math.random() < q.hitChance);
    this.destruction.physics.cap = q.maxFree; // room for a lot of rubble
    this.capT = q.capHold;
    this.onStart?.();
    return true;
  }

  update(dt) {
    const q = config.earthquake;
    if (this.cool > 0) this.cool = Math.max(0, this.cool - dt);
    if (this.capT > 0) {
      this.capT -= dt;
      if (this.capT <= 0 && this.destruction) this.destruction.physics.cap = config.physics.maxFree;
    }
    if (!this.running) return;
    this.t += dt;
    this.tickT += dt;
    this.r = Math.min(q.radius, this.t * q.speed);
    // rumble: keep the camera shaking for the whole duration, fading near the end
    const fade = Math.min(1, Math.max(0, (q.duration - this.t) / 1.0));
    this.shake?.(q.shake * dt * 6 * fade);
    if (this.tickT >= q.tick) {
      this.tickT = 0;
      this._pass(this.prev, this.r);
      this._ringDust(this.r);
      this.prev = this.r;
    }
    if (this.r >= q.radius && this.t >= q.duration) { this.running = false; this.cool = q.cooldown; this.plan = null; }
  }

  // Damage everything whose centre lies between the old and the new radius.
  _pass(r0, r1) {
    const q = config.earthquake, d = this.destruction, o = this.origin;
    const batch = [];
    let lo = 0;
    for (const s of d.structures) {
      if (s.growing || !this.plan?.get(s)) continue;
      const fixed = s.chunks.filter((c) => c.state === 'fixed');
      if (!fixed.length) continue;
      // distance of the object's middle from the player decides when the wave reaches it
      let cx = 0, cz = 0, minY = Infinity, maxY = -Infinity;
      for (const c of fixed) { cx += c.worldCenter.x; cz += c.worldCenter.z; minY = Math.min(minY, c.worldCenter.y); maxY = Math.max(maxY, c.worldCenter.y); }
      cx /= fixed.length; cz /= fixed.length;
      const dist = Math.hypot(cx - o.x, cz - o.z);
      if (dist < r0 || dist >= r1) continue;
      this.plan.set(s, false); // each object is hit once
      const h = Math.max(0.5, maxY - minY);
      for (const c of fixed) {
        const low = 1 - (c.worldCenter.y - minY) / h; // 1 at the bottom, 0 at the top
        const p = Math.min(0.95, q.breakFraction * (0.6 + 0.9 * low) * rnd(0.8, 1.2));
        if (c.grounded && Math.random() < 0.7) batch.push(c); else if (Math.random() < p) batch.push(c);
      }
    }
    // loose rubble in the band jumps
    for (const f of d.physics.free) {
      if (f.held) continue;
      const t = f.body.translation();
      const dist = Math.hypot(t.x - o.x, t.z - o.z);
      if (dist >= r0 && dist < r1) {
        const v = f.body.linvel();
        f.body.setLinvel({ x: v.x + rnd(-1, 1), y: v.y + rnd(q.jump.up[0], q.jump.up[1]), z: v.z + rnd(-1, 1) }, true);
      }
    }
    if (batch.length) {
      const mid = o.clone();
      d.shatter(batch, mid, this.camera, { speed: q.jump.out, up: q.jump.up, maxReleased: 24 });
    }
  }

  // a ring of dust running along the ground with the wave
  _ringDust(r) {
    if (!this.dust || r < 3 || r >= config.earthquake.radius) return;
    const o = this.origin;
    const n = Math.min(18, Math.max(6, Math.round(r / 4)));
    const a0 = Math.random() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2;
      const x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r;
      this.dust.emit({ x, y: this.heightAt(x, z) + 0.3, z }, DUST, 1, 1.6);
    }
  }
}
