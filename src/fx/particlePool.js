import * as THREE from 'three';

// A pooled, soft-edged particle system used for flames (additive glow) and smoke (normal blend).
// Each particle fades colour c0 -> c1 and grows size s0 -> s1 over its life. All updated on the CPU.
export class ParticlePool {
  constructor(scene, camera, { max, additive = false, drag = 1, buoyancy = 0, order = 5 }) {
    this.camera = camera;
    this.max = max;
    this.drag = drag;
    this.buoyancy = buoyancy;
    this.next = 0;
    const n = max;
    this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3);
    this.col = new Float32Array(n * 3); this.c0 = new Float32Array(n * 3); this.c1 = new Float32Array(n * 3);
    this.size = new Float32Array(n); this.s0 = new Float32Array(n); this.s1 = new Float32Array(n);
    this.alpha = new Float32Array(n); this.a0 = new Float32Array(n);
    this.life = new Float32Array(n); this.total = new Float32Array(n);

    const geo = new THREE.BufferGeometry();
    const dyn = (arr, k) => new THREE.BufferAttribute(arr, k).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', dyn(this.pos, 3));
    geo.setAttribute('aColor', dyn(this.col, 3));
    geo.setAttribute('aSize', dyn(this.size, 1));
    geo.setAttribute('aAlpha', dyn(this.alpha, 1));
    this.uniforms = { uScale: { value: 500 } };
    this.points = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `
        attribute vec3 aColor; attribute float aSize; attribute float aAlpha;
        uniform float uScale; varying vec3 vC; varying float vA;
        void main(){ vC=aColor; vA=aAlpha; vec4 mv=modelViewMatrix*vec4(position,1.0);
          gl_PointSize = min(300.0, aSize*uScale/max(0.1,-mv.z)); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `
        varying vec3 vC; varying float vA;
        void main(){ float d=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.0,d)*vA; if(a<0.01) discard; gl_FragColor=vec4(vC,a); }`,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = order;
    scene.add(this.points);
    this.resize();
  }

  resize() { this.uniforms.uScale.value = (innerHeight * 0.5) / Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2); }

  // c0/c1: [r,g,b] start and end colour. a0: starting opacity.
  emit(x, y, z, vx, vy, vz, life, s0, s1, c0, c1, a0) {
    const i = this.next;
    this.next = (this.next + 1) % this.max;
    const k = i * 3;
    this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z;
    this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz;
    this.c0[k] = c0[0]; this.c0[k + 1] = c0[1]; this.c0[k + 2] = c0[2];
    this.c1[k] = c1[0]; this.c1[k + 1] = c1[1]; this.c1[k + 2] = c1[2];
    this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a0;
    this.life[i] = this.total[i] = life;
  }

  update(dt) {
    const drag = Math.max(0, 1 - this.drag * dt);
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      this.life[i] -= dt;
      const t = Math.min(1, 1 - this.life[i] / this.total[i]); // 0 new -> 1 dead
      const k = i * 3;
      for (let j = 0; j < 3; j++) {
        this.vel[k + j] *= drag;
        this.pos[k + j] += this.vel[k + j] * dt;
        this.col[k + j] = this.c0[k + j] + (this.c1[k + j] - this.c0[k + j]) * t;
      }
      this.vel[k + 1] += this.buoyancy * dt;
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
      this.alpha[i] = this.a0[i] * Math.pow(1 - t, 1.2) * Math.min(1, t * 10 + 0.15); // quick fade-in, slow fade-out
    }
    const g = this.points.geometry.attributes;
    g.position.needsUpdate = g.aColor.needsUpdate = g.aSize.needsUpdate = g.aAlpha.needsUpdate = true;
  }

  get alive() { let n = 0; for (let i = 0; i < this.max; i++) if (this.life[i] > 0) n++; return n; }
  clear() { this.life.fill(0); this.alpha.fill(0); this.points.geometry.attributes.aAlpha.needsUpdate = true; }
  dispose() { this.points.removeFromParent(); this.points.geometry.dispose(); this.points.material.dispose(); }
}
