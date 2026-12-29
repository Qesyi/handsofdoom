import * as THREE from 'three';
import { config } from '../data/config.js';
import { ParticlePool } from '../fx/particlePool.js';

const CHAR = new THREE.Color(config.fire.charColor);
const tmp = new THREE.Vector3(), org = new THREE.Vector3(), dir = new THREE.Vector3();
const camX = new THREE.Vector3(), camY = new THREE.Vector3(), camZ = new THREE.Vector3();
const rnd = (a, b) => a + Math.random() * (b - a);

// Flame-hose spell. While an aim point is set (screen fraction 0..1) a continuous stream of flame pours
// from the player towards it. The first thing it hits catches fire; fire spreads through that object,
// chars it black and fades to smoke. Charred pieces cannot be set alight again.
export class Fire {
  constructor(scene, camera) {
    const c = config.fire;
    this.camera = camera;
    this.flames = new ParticlePool(scene, camera, { max: c.maxFlames, additive: true, drag: 0.5, buoyancy: 2.4, order: 6 });
    this.smoke = new ParticlePool(scene, camera, { max: c.maxSmoke, additive: false, drag: 0.7, buoyancy: 1.0, order: 4 });
    this.light = new THREE.PointLight(0xff7a2a, 0, 16, 1.6);
    scene.add(this.light);
    this.burning = new Set(); // chunks currently on fire (or smouldering)
    this.clones = new Set(); // materials cloned for burnt chunks, disposed on reset
    this.aim = null;
    this.spraying = false;
    this.impact = null;
    this.destruction = null;
    this.heightAt = null;
    this.emitAcc = 0;
    this.igniteT = 0;
    this.spreadT = 0;
    this.time = 0;
    this.pendingPoints = 0;
    this.rate = 0; // points per second right now (for the HUD)
    this.onCrackle = null; // () => void, called at random while things burn
  }

  bind(destruction, heightAt) { this.reset(); this.destruction = destruction; this.heightAt = heightAt; }

  reset() {
    for (const m of this.clones) m.dispose();
    this.clones.clear();
    this.burning.clear();
    this.flames.clear();
    this.smoke.clear();
    this.aim = null; this.spraying = false; this.pendingPoints = 0; this.rate = 0;
    this.light.intensity = 0;
  }

  resize() { this.flames.resize(); this.smoke.resize(); }
  setAim(a) { this.aim = a; }
  get burningCount() { return this.burning.size; }
  // world positions of chunks that are actively burning (for the heat haze); reuses one array
  heatPoints() {
    const out = (this._heat ??= []);
    out.length = 0;
    for (const c of this.burning) {
      if (!c.fire || c.fire.t >= c.fire.dur) continue;
      const p = this._pos(c, (this._hv ??= new THREE.Vector3()));
      out.push({ x: p.x, y: p.y + 0.6, z: p.z, h: 1.2 + Math.min(1.6, c.worldRadius) });
    }
    return out;
  }
  takePoints() { const p = this.pendingPoints; this.pendingPoints = 0; return p; }

  _pos(chunk, out) { return chunk.state === 'fixed' ? out.copy(chunk.worldCenter) : out.copy(chunk.mesh.position); }
  _canBurn(c) { return c.state !== 'gone' && !c.charred && !c.fire; }

  _ignite(c) {
    const m = c.mesh.material.clone(); // each burnt chunk gets its own material so it can char alone
    c.mesh.material = m;
    this.clones.add(m);
    c.charred = true; // can never be lit again
    c.fire = { t: 0, dur: rnd(...config.fire.burnTime), orig: m.color.clone(), m };
    this.burning.add(c);
  }

  // Light pieces near a point (used by lightning). chance: 0..1 per piece.
  ignitePoint(x, y, z, radius, chance) {
    const R2 = radius * radius;
    let n = 0;
    for (const s of this.destruction?.structures ?? []) {
      for (const c of s.chunks) {
        if (!this._canBurn(c) || Math.random() > chance) continue;
        this._pos(c, tmp);
        const dx = tmp.x - x, dy = tmp.y - y, dz = tmp.z - z;
        if (dx * dx + dy * dy + dz * dz < R2) { this._ignite(c); n++; }
      }
    }
    return n;
  }

  update(dt) {
    const cfg = config.fire;
    this.time += dt;
    this.spraying = !!(this.aim && this.destruction);
    if (this.spraying) this._spray(dt, cfg);
    else this.light.intensity = Math.max(0, this.light.intensity - dt * 40);
    this._burn(dt, cfg);
    this.flames.update(dt);
    this.smoke.update(dt);
  }

  _spray(dt, cfg) {
    const cam = this.camera;
    cam.updateMatrixWorld();
    cam.getWorldPosition(org);
    cam.matrixWorld.extractBasis(camX, camY, camZ);
    dir.set(this.aim.x * 2 - 1, 1 - this.aim.y * 2, 0.5).unproject(cam).sub(org).normalize();

    // where does the stream end? ground first, then the nearest chunk in the cone
    let hitT = cfg.reach, hitChunk = null;
    for (let t = 1; t < cfg.reach; t += 1) {
      tmp.copy(org).addScaledVector(dir, t);
      if (tmp.y < this.heightAt(tmp.x, tmp.z)) { hitT = t; break; }
    }
    for (const s of this.destruction.structures) {
      for (const c of s.chunks) {
        if (c.state === 'gone') continue;
        this._pos(c, tmp).sub(org);
        const t = tmp.dot(dir);
        if (t < 1 || t >= hitT) continue;
        const r = c.worldRadius * 0.7 + 0.15 + t * cfg.coneTan;
        if (tmp.lengthSq() - t * t < r * r) { hitT = t; hitChunk = c; }
      }
    }
    const hit = hitT < cfg.reach - 0.01;
    const ix = org.x + dir.x * hitT, iy = org.y + dir.y * hitT, iz = org.z + dir.z * hitT;
    this.impact = hit ? { x: ix, y: iy, z: iz } : null;

    // the stream: particles leave a point just in front of and below the camera
    const sx = org.x + camZ.x * -0.7 - camY.x * 0.55 + camX.x * (this.aim.x - 0.5) * 0.5;
    const sy = org.y + camZ.y * -0.7 - camY.y * 0.55 + camX.y * (this.aim.x - 0.5) * 0.5;
    const sz = org.z + camZ.z * -0.7 - camY.z * 0.55 + camX.z * (this.aim.x - 0.5) * 0.5;
    this.emitAcc += cfg.rate * dt;
    while (this.emitAcc >= 1) {
      this.emitAcc -= 1;
      const sp = cfg.speed * rnd(0.85, 1.15);
      const life = Math.min(rnd(0.85, 1.2), Math.max(0, (hitT - 0.7) / (sp * 0.8)));
      if (life < 0.05) continue;
      const w = cfg.spread;
      this.flames.emit(sx + rnd(-0.1, 0.1), sy + rnd(-0.1, 0.1), sz + rnd(-0.1, 0.1),
        dir.x * sp + rnd(-w, w), dir.y * sp + rnd(-w, w), dir.z * sp + rnd(-w, w),
        life, rnd(0.18, 0.3), rnd(0.9, 1.5), [1, 0.93, 0.62], [0.85, 0.2, 0.04], 0.55);
    }

    if (hit) {
      // splash where it lands
      const n = Math.round(cfg.rate * 0.25 * dt + Math.random());
      for (let i = 0; i < n; i++) {
        this.flames.emit(ix + rnd(-0.3, 0.3), iy + rnd(-0.2, 0.3), iz + rnd(-0.3, 0.3),
          rnd(-3, 3), rnd(1, 4), rnd(-3, 3), rnd(0.35, 0.7), rnd(0.4, 0.7), rnd(1.2, 2), [1, 0.8, 0.3], [0.7, 0.12, 0.02], 0.6);
      }
      this.light.position.set(ix - dir.x * 0.8, iy + 0.5, iz - dir.z * 0.8);
      this.light.intensity = rnd(7, 11);
      // ignite everything near the impact point (checked 10 times a second)
      this.igniteT += dt;
      if (this.igniteT >= 0.1) {
        this.igniteT = 0;
        const R2 = cfg.splashRadius * cfg.splashRadius;
        for (const s of this.destruction.structures) {
          for (const c of s.chunks) {
            if (!this._canBurn(c)) continue;
            this._pos(c, tmp);
            const dx = tmp.x - ix, dy = tmp.y - iy, dz = tmp.z - iz;
            if (dx * dx + dy * dy + dz * dz < R2 + c.worldRadius * 0.5) this._ignite(c);
          }
        }
        if (hitChunk && this._canBurn(hitChunk)) this._ignite(hitChunk);
      }
    } else {
      this.light.intensity = Math.max(0, this.light.intensity - dt * 40);
    }
  }

  _burn(dt, cfg) {
    let rate = 0;
    const spread = (this.spreadT += dt) >= cfg.spreadEvery;
    if (spread) this.spreadT = 0;
    const lit = [];
    for (const c of this.burning) {
      const f = c.fire;
      if (c.state === 'gone') { this.burning.delete(c); c.fire = null; continue; }
      f.t += dt;
      const p = this._pos(c, tmp);
      const sc = Math.min(1.6, Math.max(0.5, c.worldRadius));
      if (f.t < f.dur) {
        const k = f.t / f.dur;
        f.m.color.copy(f.orig).lerp(CHAR, Math.min(1, f.t / (f.dur * 0.6)));
        f.m.emissive.setRGB(1, 0.3, 0.05).multiplyScalar((1 - k) * (0.5 + 0.35 * Math.sin(this.time * 17 + c.localRadius * 40)));
        rate += (c.structure.pointsPerChunk * cfg.pointsMultiplier) / f.dur;
        this.pendingPoints += ((c.structure.pointsPerChunk * cfg.pointsMultiplier) / f.dur) * dt;
        const inten = 1 - k * 0.65;
        let nF = (3 + sc * 5) * inten * dt;
        while (nF > 0 && (nF >= 1 || Math.random() < nF)) {
          nF -= 1;
          this.flames.emit(p.x + rnd(-0.5, 0.5) * sc, p.y + sc * 0.3 + rnd(0, 0.4), p.z + rnd(-0.5, 0.5) * sc,
            rnd(-0.4, 0.4), rnd(1.5, 3), rnd(-0.4, 0.4), rnd(0.5, 0.95), 0.35 * sc, 1.0 * sc,
            [1, 0.85, 0.35], [0.8, 0.15, 0.03], 0.5);
        }
        if (Math.random() < 2.5 * dt) this._smoke(p, sc, 1);
        if (spread && f.t > 0.8) lit.push(c);
      } else if (f.t < f.dur + cfg.smolder) {
        f.m.emissive.setRGB(0, 0, 0);
        if (Math.random() < 1.6 * dt) this._smoke(p, sc, 0.7);
      } else {
        f.m.emissive.setRGB(0, 0, 0);
        c.fire = null;
        this.burning.delete(c);
      }
    }
    for (const c of lit) {
      for (const n of c.neighbors) if (this._canBurn(n) && Math.random() < cfg.spreadChance) this._ignite(n);
    }
    this.rate = rate;
    if (this.burning.size && this.onCrackle && Math.random() < Math.min(25, this.burning.size * 0.5) * dt) this.onCrackle();
  }

  _smoke(p, sc, a) {
    const g = rnd(0.1, 0.2);
    this.smoke.emit(p.x + rnd(-0.4, 0.4) * sc, p.y + sc * 0.5, p.z + rnd(-0.4, 0.4) * sc,
      rnd(-0.3, 0.3), rnd(0.8, 1.6), rnd(-0.3, 0.3), rnd(2, 3.4), 0.5 * sc, 2.6 * sc,
      [g, g, g], [g + 0.18, g + 0.18, g + 0.18], 0.42 * a);
  }

  dispose() {
    this.reset();
    this.flames.dispose();
    this.smoke.dispose();
    this.light.removeFromParent();
  }
}
