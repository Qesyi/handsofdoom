import * as THREE from 'three';
import { config } from '../data/config.js';

const TAN = new THREE.Color(0xc9b99a);
const SMOKE = new THREE.Color(0x4a4744);

// Soft dust puffs. One pooled Points object, fully updated on the CPU (a few hundred particles is cheap).
export class Dust {
  constructor(scene, camera) {
    this.camera = camera;
    this.max = config.fx.dustMax;
    const n = this.max;
    this.pos = new Float32Array(n * 3);
    this.col = new Float32Array(n * 3);
    this.size = new Float32Array(n);
    this.alpha = new Float32Array(n);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n); // seconds left
    this.total = new Float32Array(n);
    this.base = new Float32Array(n);
    this.smk = new Float32Array(n); // 1 = slow dark smoke, 0 = quick dust
    this.next = 0;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.uniforms = { uScale: { value: 500 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: `
        attribute vec3 aColor; attribute float aSize; attribute float aAlpha;
        uniform float uScale; varying vec3 vC; varying float vA;
        void main(){ vC=aColor; vA=aAlpha; vec4 mv=modelViewMatrix*vec4(position,1.0);
          gl_PointSize = aSize*uScale/max(0.1,-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `
        varying vec3 vC; varying float vA;
        void main(){ float d=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.05,d)*vA; if(a<0.01) discard; gl_FragColor=vec4(vC,a); }`,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    this.resize();
  }

  resize() { this.uniforms.uScale.value = (innerHeight * 0.5) / Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2); }

  // count puffs at pos (any {x,y,z}), tinted toward `color`. strength 0..1+ scales speed and size.
  emit(pos, color, count, strength = 1) {
    for (let k = 0; k < count; k++) {
      const i = this.next;
      this.next = (this.next + 1) % this.max;
      this.pos[i * 3] = pos.x + (Math.random() - 0.5) * 0.5;
      this.pos[i * 3 + 1] = pos.y + (Math.random() - 0.5) * 0.3;
      this.pos[i * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.5;
      const sp = (0.8 + Math.random() * 1.8) * strength;
      const a = Math.random() * Math.PI * 2;
      this.vel[i * 3] = Math.cos(a) * sp;
      this.vel[i * 3 + 1] = Math.random() * 1.6 * strength + 0.3;
      this.vel[i * 3 + 2] = Math.sin(a) * sp;
      const c = TAN.clone().lerp(color ?? TAN, 0.45);
      this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
      this.total[i] = this.life[i] = 0.7 + Math.random() * 0.9;
      this.base[i] = (0.5 + Math.random() * 0.7) * (0.6 + 0.5 * Math.min(2, strength));
      this.smk[i] = 0;
    }
  }

  // thick, slow smoke that rises and spreads (collapses, big hits)
  emitSmoke(pos, color, count, spread = 1.5) {
    for (let k = 0; k < count; k++) {
      const i = this.next;
      this.next = (this.next + 1) % this.max;
      this.pos[i * 3] = pos.x + (Math.random() - 0.5) * spread;
      this.pos[i * 3 + 1] = pos.y + Math.random() * 0.6;
      this.pos[i * 3 + 2] = pos.z + (Math.random() - 0.5) * spread;
      const a = Math.random() * Math.PI * 2, sp = 0.2 + Math.random() * 0.7;
      this.vel[i * 3] = Math.cos(a) * sp; this.vel[i * 3 + 1] = 0.8 + Math.random() * 1.2; this.vel[i * 3 + 2] = Math.sin(a) * sp;
      const c = SMOKE.clone().lerp(color ?? SMOKE, 0.25);
      this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
      this.total[i] = this.life[i] = 2.4 + Math.random() * 2.2;
      this.base[i] = 1.3 + Math.random() * 1.3;
      this.smk[i] = 1;
    }
  }

  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      this.life[i] -= dt;
      const t = 1 - Math.max(0, this.life[i]) / this.total[i]; // 0 new -> 1 dead
      const smoke = this.smk[i] > 0;
      const drag = Math.max(0, 1 - (smoke ? 0.9 : 2.2) * dt);
      for (let k = 0; k < 3; k++) { this.vel[i * 3 + k] *= drag; this.pos[i * 3 + k] += this.vel[i * 3 + k] * dt; }
      this.vel[i * 3 + 1] += (smoke ? 0.9 : 0.4) * dt; // dust drifts slightly upward, smoke climbs
      this.size[i] = this.base[i] * (1 + t * (smoke ? 3.2 : 2.2));
      this.alpha[i] = smoke ? 0.4 * Math.min(1, t * 8) * Math.pow(1 - t, 1.3) : 0.55 * Math.pow(1 - t, 1.6);
    }
    const g = this.points.geometry.attributes;
    g.position.needsUpdate = g.aColor.needsUpdate = g.aSize.needsUpdate = g.aAlpha.needsUpdate = true;
  }

  clear() { this.life.fill(0); this.alpha.fill(0); this.points.geometry.attributes.aAlpha.needsUpdate = true; }
  dispose() { this.points.removeFromParent(); this.points.geometry.dispose(); this.points.material.dispose(); }
}
