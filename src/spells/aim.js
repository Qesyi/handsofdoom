import * as THREE from 'three';

const org = new THREE.Vector3(), tmp = new THREE.Vector3();

// Shoots a ray from the camera through a screen point (x,y in 0..1).
// Returns { org, dir } as fresh vectors.
export function aimRay(camera, aim) {
  camera.updateMatrixWorld();
  const o = camera.getWorldPosition(new THREE.Vector3());
  const dir = new THREE.Vector3(aim.x * 2 - 1, 1 - aim.y * 2, 0.5).unproject(camera).sub(o).normalize();
  return { org: o, dir };
}

// What does the aim ray hit? The ground first, then the nearest intact-or-loose piece inside a widening cone.
// Returns { org, dir, t, hit, point, chunk } (chunk may be null when only the ground was hit).
export function pickTarget(camera, aim, destruction, heightAt, { reach, coneTan = 0.035, includeFree = false }) {
  const { org: o, dir } = aimRay(camera, aim);
  let hitT = reach, chunk = null;
  for (let t = 1; t < reach; t += 1.5) {
    tmp.copy(o).addScaledVector(dir, t);
    if (tmp.y < heightAt(tmp.x, tmp.z)) { hitT = t; break; }
  }
  for (const s of destruction.structures) {
    for (const c of s.chunks) {
      if (c.state === 'gone' || (c.state === 'free' && !includeFree)) continue;
      (c.state === 'fixed' ? tmp.copy(c.worldCenter) : tmp.copy(c.mesh.position)).sub(o);
      const t = tmp.dot(dir);
      if (t < 1 || t >= hitT) continue;
      const r = c.worldRadius * 0.7 + 0.15 + t * coneTan;
      if (tmp.lengthSq() - t * t < r * r) { hitT = t; chunk = c; }
    }
  }
  const hit = hitT < reach - 0.01;
  return { org: o, dir, t: hitT, hit, point: o.clone().addScaledVector(dir, hitT), chunk };
}
