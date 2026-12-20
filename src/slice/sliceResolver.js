import * as THREE from 'three';
import { config } from '../data/config.js';

const v = new THREE.Vector3();

// Which chunks does the drawn line touch? Done in SCREEN space: a chunk is cut when the stroke passes
// through the circle it covers on screen. That makes "everything behind the line" work at any depth,
// and curved strokes work for free. Returns [{ chunk, push }] where push is a world direction that sends
// each side of the cut apart (unit length, in the camera's screen plane).
export function resolveCut(stroke, camera, chunks) {
  camera.updateMatrixWorld(true);
  const aspect = camera.aspect;
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const pts = stroke.map((p) => ({ x: p.x * aspect, y: p.y })); // isotropic units: screen heights
  const { maxRange, lineHalfWidth, chunkReach } = config.slice;
  const hits = [];

  for (const chunk of chunks) {
    v.copy(chunk.worldCenter).applyMatrix4(camera.matrixWorldInverse);
    const depth = -v.z;
    if (depth < 0.5 || depth > maxRange) continue;
    const px = ((v.x / (depth * tanHalf * aspect) + 1) / 2) * aspect;
    const py = (1 - v.y / (depth * tanHalf)) / 2;
    const reach = (chunk.worldRadius * chunkReach) / (2 * depth * tanHalf) + lineHalfWidth;

    let best = Infinity, bi = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b.x - a.x, dy = b.y - a.y;
      const len2 = dx * dx + dy * dy || 1e-9;
      const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len2));
      const d = Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t));
      if (d < best) { best = d; bi = i; }
    }
    if (best > reach) continue;

    const a = pts[bi], b = pts[bi + 1];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len; // screen-plane normal of the segment (y points down)
    const side = Math.sign(nx * (px - a.x) + ny * (py - a.y)) || 1;
    const push = right.clone().multiplyScalar(nx * side).addScaledVector(up, -ny * side);
    hits.push({ chunk, push });
  }
  return hits;
}
