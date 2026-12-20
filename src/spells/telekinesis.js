import * as THREE from 'three';
import { config } from '../data/config.js';
import { aimRay } from './aim.js';
import { ParticlePool } from '../fx/particlePool.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const V = new THREE.Vector3(), T = new THREE.Vector3();

// Telekinesis spell. While the sign is held, loose rubble near you is pulled into a slowly orbiting cloud
// at the point you aim at. When the sign is dropped the whole cloud is thrown at what you were aiming at,
// and thrown pieces smash into intact objects they touch.
export class Telekinesis {
  constructor(scene, camera) {
    this.camera = camera;
    this.motes = new ParticlePool(scene, camera, { max: 320, additive: true, drag: 1.4, buoyancy: 0, order: 7 });
    this.destruction = null; this.heightAt = null;
    this.held = new Map(); // physics entry -> { r, a, b, w }
    this.thrown = []; // { f, t }
    this.pickAcc = 0;
    this.time = 0;
    this.pend = null; this.flushT = 0; // smashes are reported in batches so popups and sounds stay readable
    this.lastDir = null; this.lastOrg = null;
    this.onGrab = null; // (on: boolean) => void  (sound)
    this.onThrow = null; // (count) => void
  }

  bind(destruction, heightAt) { this.reset(); this.destruction = destruction; this.heightAt = heightAt; }
  reset() {
    this.held.clear(); this.thrown.length = 0; this.pickAcc = 0; this.lastDir = null; this.motes.clear();
  }
  resize() { this.motes.resize(); }
  get heldCount() { return this.held.size; }

  _alive(f) { return f.chunk.state === 'free'; }

  // aim: screen point (0..1) while the sign is held, otherwise null
  update(dt, aim) {
    const c = config.telekinesis;
    if (!this.destruction) return;
    this.time += dt;
    const physics = this.destruction.physics;
    for (const f of [...this.held.keys()]) if (!this._alive(f)) this.held.delete(f);

    if (aim) {
      const { org, dir } = aimRay(this.camera, aim);
      this.lastDir = dir; this.lastOrg = org;
      const target = org.clone().addScaledVector(dir, c.distance);
      target.y = Math.max(target.y, this.heightAt(target.x, target.z) + c.minHeight);
      this._pickUp(dt, org, target, physics, c);
      this._hold(dt, target, c);
    } else if (this.held.size) {
      this._throw(c);
    }
    this._thrownHits(dt, c);
    this.motes.update(dt);
  }

  _pickUp(dt, org, target, physics, c) {
    if (this.held.size >= c.maxHeld) return;
    this.pickAcc += c.grabRate * dt;
    if (this.pickAcc < 1) return;
    const cand = [];
    for (const f of physics.free) {
      if (f.held || f.age < 0.25 || !this._alive(f)) continue;
      const p = f.body.translation();
      if (Math.hypot(p.x - org.x, p.y - org.y, p.z - org.z) > c.range) continue;
      cand.push({ f, d: Math.hypot(p.x - target.x, p.y - target.y, p.z - target.z) });
    }
    cand.sort((a, b) => a.d - b.d);
    let n = Math.min(Math.floor(this.pickAcc), c.maxHeld - this.held.size, cand.length);
    this.pickAcc -= Math.floor(this.pickAcc);
    if (!n) this.pickAcc = 0;
    const wasEmpty = this.held.size === 0;
    for (let i = 0; i < n; i++) {
      const f = cand[i].f;
      f.held = true;
      f.body.setGravityScale(0, true);
      this.held.set(f, { r: rnd(...c.orbit), a: rnd(0, 6.28), b: rnd(-1, 1), w: rnd(0.6, 1.4) * (Math.random() < 0.5 ? -1 : 1) });
    }
    if (wasEmpty && this.held.size) this.onGrab?.(true);
  }

  _hold(dt, target, c) {
    let emit = 70 * dt;
    for (const [f, o] of this.held) {
      f.age = Math.min(f.age, 5); // do not expire while held
      const p = f.body.translation();
      const a = o.a + this.time * o.w;
      T.set(target.x + Math.cos(a) * o.r, target.y + o.b * o.r * 0.55, target.z + Math.sin(a) * o.r);
      V.set((T.x - p.x) * c.stiffness, (T.y - p.y) * c.stiffness, (T.z - p.z) * c.stiffness);
      if (V.length() > c.maxSpeed) V.setLength(c.maxSpeed);
      f.body.setLinvel({ x: V.x, y: V.y, z: V.z }, true);
      f.body.setAngvel({ x: o.w * 1.5, y: o.w, z: -o.w * 0.8 }, true);
      f.prevSpeed = V.length();
      if (emit > 0 && Math.random() < 0.35) {
        emit -= 1;
        this.motes.emit(p.x, p.y, p.z, rnd(-0.5, 0.5), rnd(-0.5, 0.8), rnd(-0.5, 0.5), rnd(0.35, 0.7), 0.35, 0.05, [0.5, 0.95, 1], [0.6, 0.35, 1], 0.7);
      }
    }
  }

  _throw(c) {
    const dir = this.lastDir ?? new THREE.Vector3(0, 0, -1);
    const org = this.lastOrg ?? new THREE.Vector3();
    const aimPt = org.clone().addScaledVector(dir, 45);
    let n = 0;
    for (const f of this.held.keys()) {
      const p = f.body.translation();
      V.set(aimPt.x - p.x, aimPt.y - p.y, aimPt.z - p.z).normalize();
      V.x += rnd(-c.spread, c.spread); V.y += rnd(-c.spread, c.spread); V.z += rnd(-c.spread, c.spread);
      V.normalize().multiplyScalar(c.throwSpeed * rnd(0.9, 1.1));
      f.body.setGravityScale(1, true);
      f.body.setLinvel({ x: V.x, y: V.y, z: V.z }, true);
      f.body.setAngvel({ x: rnd(-6, 6), y: rnd(-6, 6), z: rnd(-6, 6) }, true);
      f.prevSpeed = c.throwSpeed;
      f.held = false;
      this.thrown.push({ f, t: 0 });
      n++;
    }
    this.held.clear();
    this.onGrab?.(false);
    this.onThrow?.(n);
  }

  // thrown pieces break the intact pieces they touch
  _thrownHits(dt, c) {
    if (!this.thrown.length && !this.pend) return;
    const d = this.destruction;
    const fixed = [];
    for (const s of d.structures) { if (s.growing) continue; for (const ch of s.chunks) if (ch.state === 'fixed') fixed.push(ch); }
    const hit = new Set();
    const agg = { count: 0, points: 0, structures: 0, released: [] };
    const at = new THREE.Vector3();
    let nAt = 0;
    let budget = c.maxHits;
    for (const th of this.thrown) {
      th.t += dt;
      const f = th.f;
      if (!this._alive(f)) { th.dead = true; continue; }
      if (th.t > c.hitWindow) { th.dead = true; continue; }
      const p = f.body.translation(), v = f.body.linvel();
      const speed = Math.hypot(v.x, v.y, v.z);
      if (speed < 8 || budget <= 0) continue;
      const reach = f.chunk.worldRadius * 0.8 + c.hitRadius;
      const mine = [];
      for (const ch of fixed) {
        if (hit.has(ch)) continue;
        const dx = ch.worldCenter.x - p.x, dy = ch.worldCenter.y - p.y, dz = ch.worldCenter.z - p.z;
        const r = reach + ch.worldRadius * 0.8;
        if (dx * dx + dy * dy + dz * dz < r * r) { mine.push(ch); hit.add(ch); if (--budget <= 0) break; }
      }
      if (!mine.length) continue;
      const dir = V.set(v.x, 0, v.z).normalize();
      const origin = new THREE.Vector3(p.x - dir.x * 2, p.y, p.z - dir.z * 2);
      const r = d.shatter(mine, origin, this.camera, { speed: speed * c.hitSpeedFrac, up: [2, 6], event: false, maxReleased: 12 });
      agg.count += r.count; agg.points += r.points; agg.structures += r.structures; agg.released.push(...r.released);
      at.add(V.set(p.x, p.y, p.z)); nAt++;
      f.body.setLinvel({ x: v.x * 0.65, y: v.y * 0.65, z: v.z * 0.65 }, true); // the thrown piece loses some speed
    }
    this.thrown = this.thrown.filter((t) => !t.dead);
    if (agg.count) {
      this.pend ??= { count: 0, points: 0, structures: 0, released: [], at: new THREE.Vector3(), n: 0 };
      const P = this.pend;
      P.count += agg.count; P.points += agg.points; P.structures += agg.structures; P.released.push(...agg.released);
      P.at.add(at.multiplyScalar(1 / Math.max(1, nAt))); P.n++;
    }
    this.flushT += dt;
    if (this.pend && this.flushT >= 0.15) {
      const P = this.pend;
      this.pend = null; this.flushT = 0;
      document.dispatchEvent(new CustomEvent('destroyed', { detail: { count: P.count, points: Math.round(P.points), structures: P.structures, released: P.released.slice(0, 40), at: this._screen(P.at.multiplyScalar(1 / P.n)) } }));
    }
  }

  _screen(p) {
    const v = p.clone().project(this.camera);
    return v.z < 1 ? { x: Math.min(0.9, Math.max(0.1, (v.x + 1) / 2)), y: Math.min(0.85, Math.max(0.15, (1 - v.y) / 2)) } : { x: 0.5, y: 0.45 };
  }

  dispose() { this.reset(); this.motes.dispose(); }
}
