import * as THREE from 'three';
import { config } from '../data/config.js';
import { resolveCut } from './sliceResolver.js';

const ease = (k) => 1 - Math.pow(1 - k, 3) * (1 + 0.6 * Math.sin(k * 3)); // quick grow with a tiny overshoot-ish settle

// Ties it together: a slice stroke -> chunks the line touches -> released into physics,
// then anything left without support (its link to the ground is cut) falls too.
// Also regrows wrecked objects after a delay, so the world refills.
export class Destruction {
  constructor(physics, root) {
    this.physics = physics;
    this.root = root; // scene group that loose chunks get moved into
    this.structures = [];
    this.time = 0;
    this._check = 0;
  }

  add(structure) {
    this.structures.push(structure);
    for (const c of structure.chunks) this.physics.addFixed(c);
  }

  cut(stroke, camera) {
    const fixed = [];
    for (const s of this.structures) {
      if (s.growing) continue; // still sprouting: leave it alone
      for (const c of s.chunks) if (c.state === 'fixed') fixed.push(c);
    }
    const hits = resolveCut(stroke, camera, fixed);
    if (!hits.length) return { count: 0, points: 0, structures: 0 };

    const p = config.physics;
    const forward = new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld);
    const touched = new Map(); // structure -> sum of the cut chunks' positions (pivot of the tipping)
    const tipDir = this._tipDirection(stroke, camera, forward);
    let count = 0, points = 0;
    const released = []; // where pieces broke loose, for dust (capped)

    for (const { chunk, push } of hits) {
      if (released.length < 50) released.push({ pos: chunk.worldCenter.clone(), color: chunk.mesh.material.color });
      const vel = push.clone().multiplyScalar(p.cutSpeed).addScaledVector(forward, p.forwardSpeed);
      vel.y += p.liftSpeed;
      this._release(chunk, vel);
      const acc = touched.get(chunk.structure) ?? { sum: new THREE.Vector3(), n: 0 };
      acc.sum.add(chunk.worldCenter); acc.n++;
      touched.set(chunk.structure, acc);
      count++; points += chunk.structure.pointsPerChunk;
    }
    // Whatever lost its connection to the ground tips over around the cut instead of just dropping.
    for (const [st, acc] of touched) {
      const pivot = acc.sum.clone().divideScalar(acc.n);
      for (const c of st.findUnsupported()) {
        this._topple(c, pivot, tipDir);
        count++; points += st.pointsPerChunk;
      }
    }
    const at = stroke.reduce((a, q) => ({ x: a.x + q.x / stroke.length, y: a.y + q.y / stroke.length }), { x: 0, y: 0 });
    const result = { count, points: Math.round(points), structures: touched.size, at, released };
    document.dispatchEvent(new CustomEvent('destroyed', { detail: result }));
    return result;
  }

  // Break the given intact chunks loose with a burst away from `origin` (lightning, earthquake, thrown rubble).
  // Pieces fly outward and up; whatever loses its link to the ground tips over away from the origin.
  // opts: { speed, up: number|[min,max], event: dispatch 'destroyed' (default true), maxReleased: dust spots kept }
  // Returns { count, points, structures, released }.
  shatter(chunks, origin, camera, opts = {}) {
    const { speed = 6, up = 4, event = true, maxReleased = 40 } = opts;
    const touched = new Map();
    const released = [];
    let count = 0, points = 0;
    const upv = () => (Array.isArray(up) ? up[0] + Math.random() * (up[1] - up[0]) : up);
    for (const chunk of chunks) {
      if (chunk.state !== 'fixed' || chunk.structure.growing) continue;
      const away = chunk.worldCenter.clone().sub(origin).setY(0);
      if (away.lengthSq() < 1e-4) away.set(Math.random() - 0.5, 0, Math.random() - 0.5);
      away.normalize();
      const vel = away.multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      vel.x += (Math.random() - 0.5) * 2; vel.z += (Math.random() - 0.5) * 2;
      vel.y = upv();
      if (released.length < maxReleased) released.push({ pos: chunk.worldCenter.clone(), color: chunk.mesh.material.color });
      this._release(chunk, vel);
      const acc = touched.get(chunk.structure) ?? { sum: new THREE.Vector3(), n: 0 };
      acc.sum.add(chunk.worldCenter); acc.n++;
      touched.set(chunk.structure, acc);
      count++; points += chunk.structure.pointsPerChunk;
    }
    for (const [st, acc] of touched) {
      const pivot = acc.sum.clone().divideScalar(acc.n);
      const dir = pivot.clone().sub(origin).setY(0);
      if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0);
      dir.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), (Math.random() - 0.5) * 0.5);
      for (const c of st.findUnsupported()) {
        this._topple(c, pivot, dir);
        count++; points += st.pointsPerChunk;
      }
    }
    const result = { count, points: Math.round(points), structures: touched.size, released };
    if (event && count) {
      let at = { x: 0.5, y: 0.45 };
      if (camera) {
        const v = origin.clone().project(camera);
        if (v.z < 1) at = { x: Math.min(0.9, Math.max(0.1, (v.x + 1) / 2)), y: Math.min(0.85, Math.max(0.15, (1 - v.y) / 2)) };
      }
      document.dispatchEvent(new CustomEvent('destroyed', { detail: { ...result, at } }));
    }
    return result;
  }

  // Horizontal direction that cut-off parts tip towards: along the swipe (like a katana cut sliding off),
  // mixed with "away from you". A vertical swipe just topples things away from you.
  _tipDirection(stroke, camera, forward) {
    const t = config.physics.tip;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const a = stroke[0], b = stroke[stroke.length - 1];
    const swing = right.multiplyScalar((b.x - a.x) * camera.aspect).addScaledVector(up, -(b.y - a.y));
    swing.y = 0;
    const away = forward.clone().setY(0).normalize();
    const dir = swing.length() < 0.05 ? away : swing.normalize().addScaledVector(away, t.forwardBias);
    dir.normalize();
    return dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), (Math.random() - 0.5) * 0.4);
  }

  // Rigid tip-over: every loose chunk rotates as one body around the pivot (the cut).
  _topple(chunk, pivot, dir) {
    const t = config.physics.tip;
    const axis = new THREE.Vector3(0, 1, 0).cross(dir).normalize(); // rotating about this moves the top towards dir
    const r = chunk.worldCenter.clone().sub(pivot);
    const vel = new THREE.Vector3().crossVectors(axis, r).multiplyScalar(t.spin).addScaledVector(dir, t.slide);
    if (vel.length() > t.maxSpeed) vel.setLength(t.maxSpeed);
    this._release(chunk, vel, axis.multiplyScalar(t.spin));
  }

  _release(chunk, vel, spin) {
    this.root.attach(chunk.mesh); // keep world pose, leave the structure group
    const s = config.physics.spin;
    this.physics.release(chunk, vel, spin ?? { x: (Math.random() - 0.5) * s, y: (Math.random() - 0.5) * s, z: (Math.random() - 0.5) * s });
  }

  update(dt) {
    this.physics.step(dt);
    this.time += dt;
    const grow = config.respawn.growSeconds;
    for (const s of this.structures) {
      if (!s.growing) continue;
      s.growT += dt;
      const k = Math.min(1, s.growT / grow);
      s.group.scale.setScalar(s.targetScale * Math.max(0.02, k >= 1 ? 1 : ease(k)));
      if (k >= 1) s.growing = false;
    }
    this._check += dt;
    if (this._check >= 0.5) { this._check = 0; this._respawnPass(); }
  }

  _respawnPass() {
    const { wreckedFraction, delay, burntDelay } = config.respawn;
    for (let i = 0; i < this.structures.length; i++) {
      const s = this.structures[i];
      if (!s.make || s.growing) continue;
      // 1) wrecked: only a few pieces still stand
      const fixed = s.chunks.filter((c) => c.state === 'fixed').length;
      if (fixed / s.chunks.length <= wreckedFraction) {
        s.wreckedAt ??= this.time;
        if (this.time - s.wreckedAt >= delay) { this._respawn(i); continue; }
      } else s.wreckedAt = null;
      // 2) burnt: has charred pieces, nothing is burning any more, and it has stayed that way for a while
      const charred = s.chunks.some((c) => c.charred && c.state !== 'gone');
      const burning = s.chunks.some((c) => c.fire);
      if (charred && !burning) {
        s.burntAt ??= this.time;
        if (this.time - s.burntAt >= burntDelay) this._respawn(i);
      } else s.burntAt = null;
    }
  }

  // Clear what is left of a wrecked or burnt object and grow a fresh one in the same spot.
  _respawn(i) {
    const old = this.structures[i];
    for (const c of old.chunks) {
      if (c.state !== 'fixed') continue;
      this.physics.removeFixed(c);
      c.mesh.removeFromParent();
      c.mesh.geometry.dispose();
      if (c.charred) c.mesh.material.dispose(); // its own burnt-material copy
      c.state = 'gone';
    }
    old.group.removeFromParent();
    const fresh = old.make(); // built at full size, with its colliders added below
    this.structures[i] = fresh;
    for (const c of fresh.chunks) this.physics.addFixed(c);
    fresh.growing = true;
    fresh.growT = 0;
    fresh.group.scale.setScalar(fresh.targetScale * 0.02);
  }

  dispose() { this.physics.dispose(); }
}
