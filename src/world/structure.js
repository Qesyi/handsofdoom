import * as THREE from 'three';

// One destructible object (house, tree...) = a set of chunks plus knowledge of what holds what up.
// Built from a prefab Group BEFORE it is moved into the world, so adjacency is computed in clean local space.
export class Structure {
  constructor(group, spec) {
    this.group = group;
    this.points = spec.points;
    this.type = spec.type;
    group.updateMatrixWorld(true);
    this.chunks = group.children.map((mesh) => {
      const box = new THREE.Box3().setFromObject(mesh);
      return {
        mesh, structure: this, box, state: 'fixed', collider: null,
        charred: false, fire: null, // set by the fire spell
        grounded: box.min.y < 0.15, // touches the ground
        localCenter: box.getCenter(new THREE.Vector3()),
        localRadius: box.getSize(new THREE.Vector3()).length() / 2,
        worldCenter: new THREE.Vector3(), worldRadius: 1, neighbors: [],
      };
    });
    const pad = 0.06;
    for (let i = 0; i < this.chunks.length; i++) {
      for (let j = i + 1; j < this.chunks.length; j++) {
        const a = this.chunks[i], b = this.chunks[j];
        if (a.box.clone().expandByScalar(pad).intersectsBox(b.box)) { a.neighbors.push(b); b.neighbors.push(a); }
      }
    }
    this.pointsPerChunk = this.points / this.chunks.length;
  }

  // Call after the group has been positioned/rotated/scaled in the world.
  finalize() {
    this.group.updateMatrixWorld(true);
    const s = this.group.scale.x;
    for (const c of this.chunks) {
      c.worldCenter.copy(c.localCenter).applyMatrix4(this.group.matrixWorld);
      c.worldRadius = c.localRadius * s;
    }
  }

  // Fixed chunks that are no longer connected to the ground through other fixed chunks.
  findUnsupported() {
    const seen = new Set();
    const stack = [];
    for (const c of this.chunks) if (c.state === 'fixed' && c.grounded) { seen.add(c); stack.push(c); }
    while (stack.length) {
      for (const n of stack.pop().neighbors) {
        if (n.state === 'fixed' && !seen.has(n)) { seen.add(n); stack.push(n); }
      }
    }
    return this.chunks.filter((c) => c.state === 'fixed' && !seen.has(c));
  }
}
