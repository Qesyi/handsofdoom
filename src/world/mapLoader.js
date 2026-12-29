import * as THREE from 'three';
import { makeHeightFn, createTerrain, makeRng } from './hill.js';
import { prefabs } from './allPrefabs.js';
import { tex, tiled } from './textures.js';
import { Structure } from './structure.js';
import { PhysicsWorld } from '../physics/physicsWorld.js';
import { Destruction } from '../slice/destruction.js';

// A big inside-out sphere with a horizon -> zenith colour gradient. Goes through the same tone mapping and
// colour conversion as the rest of the scene, so its horizon matches the fog exactly.
// Optional night extras on the sky: a scatter of stars and a glowing moon (map.sky.stars / map.sky.moon).
function createStars(count) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const y = Math.random() * 0.95 + 0.04, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * r * 330, y * 330, Math.sin(a) * r * 330], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, sizeAttenuation: false, fog: false, depthWrite: false, transparent: true, opacity: 0.85 }));
  stars.renderOrder = -9; stars.frustumCulled = false;
  return stars;
}
function createMoon(m, sunPos) {
  const d = new THREE.Vector3(...(m.dir ?? sunPos)).normalize().multiplyScalar(320);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(m.size ?? 14, 40), new THREE.MeshBasicMaterial({ color: m.color ?? 0xf3f6ff, fog: false, toneMapped: false, depthWrite: false }));
  moon.position.copy(d); moon.lookAt(0, 0, 0); moon.renderOrder = -8;
  const halo = new THREE.Mesh(new THREE.CircleGeometry((m.size ?? 14) * 2.6, 40), new THREE.MeshBasicMaterial({ color: m.color ?? 0xf3f6ff, fog: false, toneMapped: false, depthWrite: false, transparent: true, opacity: 0.12 }));
  halo.position.copy(d).multiplyScalar(0.99); halo.lookAt(0, 0, 0); halo.renderOrder = -8;
  const g = new THREE.Group(); g.add(halo, moon);
  return g;
}

function createSky(horizon, top) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uHorizon: { value: new THREE.Color(horizon) }, uTop: { value: new THREE.Color(top) } },
    vertexShader: 'varying float vY; void main(){ vY = normalize(position).y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uHorizon; uniform vec3 uTop; varying float vY;
      void main(){ gl_FragColor = vec4(mix(uHorizon, uTop, smoothstep(0.0, 0.65, vY)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(350, 32, 16), mat);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  return sky;
}

// Builds everything that belongs to one map, and can throw it away again.
// Call initPhysics() once before using this.
export function loadMap(map, scene, camera, renderer) {
  const root = new THREE.Group();
  const heightAt = makeHeightFn(map.terrain);

  scene.background = new THREE.Color(map.sky.color);
  scene.fog = new THREE.Fog(map.sky.color, map.sky.fogNear, map.sky.fogFar);

  const sky = createSky(map.sky.color, map.sky.top ?? map.sky.color);
  sky.position.set(0, heightAt(0, 0) + 1.7, 0);
  root.add(sky);
  if (map.sky.stars || map.sky.moon) {
    const extras = new THREE.Group();
    if (map.sky.stars) extras.add(createStars(map.sky.stars));
    if (map.sky.moon) extras.add(createMoon(map.sky.moon, map.light.sunPos));
    extras.position.copy(sky.position);
    root.add(extras);
  }

  const L = map.light;
  root.add(new THREE.HemisphereLight(L.sky, L.ground, L.hemi));
  // a bright sun disc in the sky (very bright on purpose: bloom and the god rays pick it up). Night maps have the moon instead.
  const lightDir = new THREE.Vector3(...(map.sky.moon?.dir ?? L.sunPos)).normalize();
  if (!map.sky.moon) {
    const sunMat = (k, op) => new THREE.MeshBasicMaterial({ color: new THREE.Color(L.sun).lerp(new THREE.Color(1, 1, 1), 0.5).multiplyScalar(k), fog: false, depthWrite: false, transparent: op < 1, opacity: op, toneMapped: false });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(9, 32), sunMat(7, 1));
    const glow = new THREE.Mesh(new THREE.CircleGeometry(24, 32), sunMat(1.6, 0.1));
    for (const m of [glow, disc]) { m.position.copy(lightDir).multiplyScalar(320).add(sky.position); m.lookAt(sky.position); m.renderOrder = -9; m.frustumCulled = false; root.add(m); }
  }
  const sun = new THREE.DirectionalLight(L.sun, L.sunIntensity);
  sun.position.set(...L.sunPos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -78, right: 78, top: 78, bottom: -78, near: 1, far: 260 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  root.add(sun);

  const terrain = createTerrain(map.terrain, heightAt, tex, tiled);
  root.add(terrain);
  const physics = new PhysicsWorld();
  physics.addTerrain(terrain);
  scene.add(root);
  const destruction = new Destruction(physics, root);

  // Optional paved square in the middle (the player stands in it).
  if (map.plaza) {
    const y = heightAt(0, 0);
    const paving = map.plaza.texture ? tiled(tex[map.plaza.texture]?.(), 6) : null;
    const disk = (radius, color, lift) => {
      const geo = new THREE.CircleGeometry(radius, 64).rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 1, map: paving, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.position.y = y + lift;
      m.receiveShadow = true;
      root.add(m);
    };
    disk(map.plaza.radius, map.plaza.color, 0.03);
    disk(map.plaza.radius * 0.55, map.plaza.inner, 0.04);
  }

  // Work out where everything goes. Each map object spec places things in one of three ways:
  //   at:   [[x, z], ...]                      exact spots (facing the centre)
  //   ring: { r, start, end, jitterDeg, jitterR }  evenly spread along a ring around the centre (facing it)
  //   (neither) minR..maxR                     random scatter, random rotation
  // Specs are placed in the order listed, so important things go first and are never crowded out.
  const rng = makeRng(map.seed);
  const D2R = Math.PI / 180;
  const items = [];
  for (const spec of map.objects) {
    if (spec.at) {
      for (const [x, z] of spec.at) items.push({ spec, gen: () => ({ x, z, face: true }) });
      continue;
    }
    for (let i = 0; i < spec.count; i++) {
      if (spec.ring) {
        const R = spec.ring;
        const base = R.start + ((i + 0.5) / spec.count) * (R.end - R.start);
        items.push({ spec, gen: (t) => {
          const j = t === 0 ? 0.25 : 1; // first try sits near its even spot, retries wander further
          const a = (base + (rng() - 0.5) * 2 * R.jitterDeg * j) * D2R;
          const r = R.r + (rng() - 0.5) * 2 * R.jitterR * j;
          return { x: Math.cos(a) * r, z: Math.sin(a) * r, face: true };
        } });
      } else {
        items.push({ spec, gen: () => {
          const a = rng() * Math.PI * 2;
          const r = spec.minR + rng() * (spec.maxR - spec.minR);
          return { x: Math.cos(a) * r, z: Math.sin(a) * r, face: false };
        } });
      }
    }
  }

  const placed = [];
  for (const { spec, gen } of items) {
    for (let tries = 0; tries < 30; tries++) {
      const { x, z, face } = gen(tries);
      if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < spec.clearance + p.r)) continue;
      const scale = spec.scale[0] + rng() * (spec.scale[1] - spec.scale[0]);
      let y = heightAt(x, z);
      if (map.settle) { // on slopes: sit on the lowest point under the footprint, so nothing hovers
        const rr = Math.min(4, spec.clearance * 0.5);
        for (let k = 0; k < 8; k++) y = Math.min(y, heightAt(x + Math.cos(k * 0.785) * rr, z + Math.sin(k * 0.785) * rr));
      }
      const ry = face ? Math.atan2(-x, -z) + (rng() - 0.5) * 0.12 : rng() * Math.PI * 2; // doors face the centre
      // make() builds a fresh copy in this exact spot (used at start and when it respawns)
      const make = () => {
        const obj = prefabs[spec.type]();
        const structure = new Structure(obj, spec); // measure chunks before the object is moved
        obj.scale.setScalar(scale);
        obj.position.set(x, y, z);
        obj.rotation.y = ry;
        root.add(obj);
        structure.finalize();
        structure.make = make;
        structure.targetScale = scale;
        return structure;
      };
      destruction.add(make());
      placed.push({ x, z, r: spec.clearance });
      break;
    }
  }

  physics.warmup(); // first cut should not hitch
  camera.position.set(0, heightAt(0, 0) + 1.7, 0); // the player never moves

  return {
    map, destruction, heightAt,
    light: { dir: lightDir, color: map.sky.moon?.color ?? L.sun, rays: map.sky.moon ? 0.5 : 1 },
    dispose() {
      destruction.dispose();
      scene.remove(root);
      root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
      renderer.renderLists.dispose();
    },
  };
}
