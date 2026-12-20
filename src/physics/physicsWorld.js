import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { config } from '../data/config.js';

let ready = null;
export const initPhysics = () => (ready ??= RAPIER.init());

const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3();

// Collider shape for a chunk mesh, using its current world scale.
function shapeFor(mesh, scale) {
  const { kind, dims } = mesh.userData;
  if (kind === 'box') return RAPIER.ColliderDesc.cuboid((dims[0] / 2) * scale.x, (dims[1] / 2) * scale.y, (dims[2] / 2) * scale.z);
  const src = mesh.geometry.attributes.position;
  const verts = new Float32Array(src.count * 3);
  for (let i = 0; i < src.count; i++) {
    verts[i * 3] = src.getX(i) * scale.x; verts[i * 3 + 1] = src.getY(i) * scale.y; verts[i * 3 + 2] = src.getZ(i) * scale.z;
  }
  return RAPIER.ColliderDesc.convexHull(verts) ?? RAPIER.ColliderDesc.ball(0.4 * scale.x);
}

export class PhysicsWorld {
  constructor() {
    this.world = new RAPIER.World({ x: 0, y: config.physics.gravity, z: 0 });
    this.free = []; // loose, simulated chunks
    this.acc = 0;
    this.cap = config.physics.maxFree; // loose-piece cap (the earthquake raises it for a while)
    this.onImpact = null; // (position, strength m/s lost, THREE.Color, chunk radius) => void, set by the game for dust and sound
  }

  addTerrain(mesh) {
    const g = mesh.geometry;
    const verts = new Float32Array(g.attributes.position.array);
    const idx = Uint32Array.from(g.index.array);
    this.world.createCollider(RAPIER.ColliderDesc.trimesh(verts, idx).setFriction(1));
  }

  // Intact chunks are static colliders so loose pieces land on them instead of passing through.
  addFixed(chunk) {
    const m = chunk.mesh;
    m.updateWorldMatrix(true, false);
    m.matrixWorld.decompose(pos, quat, scl);
    const desc = shapeFor(m, scl).setTranslation(pos.x, pos.y, pos.z).setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w }).setFriction(0.7);
    chunk.collider = this.world.createCollider(desc);
  }

  removeFixed(chunk) {
    if (chunk.collider) { this.world.removeCollider(chunk.collider, true); chunk.collider = null; }
  }

  // Turn a fixed chunk into a falling rigid body. The mesh must already live in the scene root.
  release(chunk, vel, spin) {
    if (chunk.collider) { this.world.removeCollider(chunk.collider, true); chunk.collider = null; }
    const m = chunk.mesh;
    m.updateWorldMatrix(true, false);
    m.matrixWorld.decompose(pos, quat, scl);
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y, pos.z).setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w })
        .setLinvel(vel.x, vel.y, vel.z).setAngvel(spin).setLinearDamping(0.05).setAngularDamping(0.3),
    );
    this.world.createCollider(shapeFor(m, scl).setFriction(config.physics.friction).setRestitution(0.12), body);
    chunk.state = 'free';
    this.free.push({ chunk, body, age: 0, baseScale: m.scale.x, prevSpeed: Math.hypot(vel.x, vel.y, vel.z) });
    while (this.free.length > this.cap) {
      const i = this.free.findIndex((f) => !f.held); // oldest piece that is not being held by telekinesis
      this._remove(i < 0 ? 0 : i);
    }
  }

  step(dt) {
    this.acc += Math.min(dt, 0.05);
    const h = 1 / 60;
    while (this.acc >= h) { this.world.timestep = h; this.world.step(); this.acc -= h; }
    const { lifetime, fade } = config.physics;
    for (let i = this.free.length - 1; i >= 0; i--) {
      const f = this.free[i];
      f.age += dt;
      const t = f.body.translation(), r = f.body.rotation();
      if (t.y < -30 || f.age > lifetime) { this._remove(i); continue; }
      const lv = f.body.linvel(), speed = Math.hypot(lv.x, lv.y, lv.z);
      if (this.onImpact && !f.held && f.age > 0.2 && f.prevSpeed - speed > config.fx.impactDrop) {
        this.onImpact(t, f.prevSpeed - speed, f.chunk.mesh.material.color, f.chunk.worldRadius);
      }
      f.prevSpeed = speed;
      f.chunk.mesh.position.set(t.x, t.y, t.z);
      f.chunk.mesh.quaternion.set(r.x, r.y, r.z, r.w);
      const left = lifetime - f.age;
      if (left < fade) f.chunk.mesh.scale.setScalar(f.baseScale * Math.max(0.01, left / fade));
    }
  }

  _remove(i) {
    const f = this.free[i];
    this.free.splice(i, 1);
    this.world.removeRigidBody(f.body);
    f.chunk.mesh.removeFromParent();
    f.chunk.mesh.geometry.dispose();
    if (f.chunk.charred) f.chunk.mesh.material.dispose(); // its own burnt-material copy
    f.chunk.state = 'gone';
  }

  // Spin up the engine on throw-away bodies far away, so the first real cut does not hitch.
  warmup() {
    const bodies = [];
    for (let i = 0; i < 24; i++) {
      const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(i * 3, 800, 0));
      const verts = new Float32Array([-1, -1, -1, 1, -1, -1, 0, 1, 0, 0, -1, 1, 0.5, 0.2, 0.5]);
      this.world.createCollider(RAPIER.ColliderDesc.convexHull(verts) ?? RAPIER.ColliderDesc.ball(1), b);
      bodies.push(b);
    }
    for (let i = 0; i < 6; i++) this.world.step();
    for (const b of bodies) this.world.removeRigidBody(b);
  }

  dispose() { this.world.free(); this.free = []; }
}
