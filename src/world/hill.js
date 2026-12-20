import * as THREE from 'three';
import { config } from '../data/config.js';

// Small seeded RNG so layouts are reproducible when debugging.
export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Returns a height function for a map's terrain data:
// a hill under the player plus rolling land that flattens near the hilltop.
export function makeHeightFn({ hillHeight, hillRadius, roughness, flatRadius = 0 }) {
  return (x, z) => {
    const d = Math.hypot(x, z);
    const hill = hillHeight * Math.exp(-(d * d) / (hillRadius * hillRadius));
    const rolling = Math.sin(x * 0.07) * Math.cos(z * 0.06) * 1.2 + Math.sin(x * 0.15 + z * 0.1) * 0.4;
    const k = Math.min(1, d / 20);
    const h = hill + rolling * roughness * k;
    if (!flatRadius) return h;
    // perfectly flat ground out to flatRadius (a village square), blending into the land beyond it
    const t = Math.min(1, Math.max(0, (d - flatRadius) / 12));
    return h * (t * t * (3 - 2 * t));
  };
}

// terrain.texture: name of a procedural texture to tile over the ground; terrain.tint: { high, from, to } blends
// the ground colour towards `high` between the heights `from` and `to` (snow on a mountain top).
export function createTerrain(terrain, heightAt, tex, tiled) {
  const size = config.groundSize;
  const geo = new THREE.PlaneGeometry(size, size, 160, 160);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: terrain.tint ? 0xffffff : terrain.color, roughness: 1, flatShading: true });
  if (terrain.tint) {
    const lo = new THREE.Color(terrain.color), hi = new THREE.Color(terrain.tint.high), c = new THREE.Color();
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const k = Math.min(1, Math.max(0, (pos.getY(i) - terrain.tint.from) / (terrain.tint.to - terrain.tint.from)));
      c.copy(lo).lerp(hi, k * k * (3 - 2 * k));
      cols.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    mat.vertexColors = true;
  }
  if (terrain.texture && tex) mat.map = tiled(tex[terrain.texture]?.(), terrain.textureRepeat ?? 40);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}
