import * as THREE from 'three';
import { maps } from './data/maps/index.js';
import { loadMap } from './world/mapLoader.js';
import { initPhysics } from './physics/physicsWorld.js';
import { Dust } from './fx/dust.js';
import { ParticlePool } from './fx/particlePool.js';
import { Fire } from './spells/fire.js';
import { Lightning } from './spells/lightning.js';
import { createSliceLine } from './slice/sliceLine.js';

// The hero background of the landing page: the real game maps, rendered live. The camera stands where the player
// would and turns slowly through 360 degrees. Every few seconds a demo spell hits something in view (slice, fire or
// lightning), and the map changes by itself every CYCLE seconds (or when a map button is pressed).
const CYCLE = 16;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(max-width: 700px)').matches;
const $ = (q) => document.querySelector(q);
const stage = $('#stage'), fade = $('#fade'), flashEl = $('#flash'), picker = $('#picker'), playBtn = $('#play');

// mote colour and camera tilt per map (ids from data/maps)
const LOOK = {
  village: { motes: [1, 0.95, 0.75], pitch: 0.05 }, forest: { motes: [0.85, 1, 0.8], pitch: 0.04 },
  ruins: { motes: [1, 0.85, 0.55], pitch: 0.04 }, city: { motes: [1, 0.7, 0.45], pitch: 0.1 },
  mountain: { motes: [0.9, 0.95, 1], pitch: -0.1 },
};

// map buttons
picker.innerHTML = maps.map((m, i) => `<button type="button" data-i="${i}" aria-pressed="false"><i style="--a:#${m.sky.color.toString(16).padStart(6, '0')};--b:#${(m.terrain.color).toString(16).padStart(6, '0')}"></i><span>${m.name}</span><b></b></button>`).join('');
const buttons = [...picker.querySelectorAll('button')];

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: !phone, alpha: false });
} catch (e) { console.warn('WebGL unavailable, using the plain background', e); }

if (renderer) {
  renderer.setPixelRatio(phone ? 1 : Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = !phone;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  stage.appendChild(renderer.domElement);
  run().catch((e) => console.error(e));
}

async function run() {
  await initPhysics();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 400);
  camera.rotation.order = 'YXZ';
  const dust = new Dust(scene, camera);
  const motes = new ParticlePool(scene, camera, { max: 260, additive: true, drag: 0.2, buoyancy: 0.05, order: 7 });
  const fire = new Fire(scene, camera);
  const lightning = new Lightning(scene, camera);
  const sliceLine = createSliceLine();
  fire.onCrackle = null;

  let cur = null, idx = -1, yaw = Math.random() * 6.28, t = 0, cycleT = 0, busy = false;
  let demoT = 3.5, spell = null; // spell: { kind, t, at }

  function setUI(i) {
    buttons.forEach((b, k) => { b.setAttribute('aria-pressed', String(k === i)); b.classList.toggle('on', k === i); b.querySelector('b').style.width = '0'; });
    playBtn.href = `play.html?map=${maps[i].id}`;
  }

  async function show(i) {
    if (busy || i === idx) return;
    busy = true;
    fade.style.opacity = '1';
    await new Promise((r) => setTimeout(r, idx < 0 ? 0 : 450)); // let the fade-out finish
    cur?.dispose();
    const m = maps[i];
    cur = loadMap(m, scene, camera, renderer);
    cur.destruction.physics.onImpact = (pos, strength, color, radius) => dust.emit(pos, color, Math.min(7, 2 + Math.floor(strength / 3) + Math.round(radius)), Math.min(1.6, strength / 9 + radius * 0.2));
    fire.bind(cur.destruction, cur.heightAt);
    lightning.bind(cur.destruction, cur.heightAt, fire);
    dust.clear(); motes.clear();
    idx = i; cycleT = 0; spell = null; demoT = 3.5;
    setUI(i);
    renderer.compile(scene, camera);
    document.body.classList.add('ready');
    fade.style.opacity = '0';
    busy = false;
  }
  buttons.forEach((b) => b.addEventListener('click', () => { show(Number(b.dataset.i)); }));
  await show(Math.floor(Math.random() * maps.length));

  // after a spell breaks things, throw up dust where the pieces came loose
  document.addEventListener('destroyed', (e) => { for (const { pos, color } of e.detail.released ?? []) dust.emit(pos, color, 2, 0.8); });

  const v = new THREE.Vector3();
  // a structure that is in view, not too near or far, and still standing
  function pickTarget() {
    camera.updateMatrixWorld(true);
    const org = camera.getWorldPosition(new THREE.Vector3());
    const cands = [];
    for (const s of cur.destruction.structures) {
      if (s.growing || s.chunks.length < 8 || s.chunks.filter((c) => c.state === 'fixed').length < s.chunks.length * 0.9) continue;
      const box = new THREE.Box3().setFromObject(s.group);
      const mid = box.getCenter(new THREE.Vector3());
      const dist = mid.distanceTo(org);
      if (dist < 12 || dist > 55) continue;
      const p = mid.clone().project(camera);
      if (p.z > 1 || Math.abs(p.x) > 0.75 || p.y < -0.45 || p.y > 0.5) continue;
      // screen box of the object, for the slice stroke
      let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
      for (const cx of [box.min.x, box.max.x]) for (const cy of [box.min.y, box.max.y]) for (const cz of [box.min.z, box.max.z]) {
        const q = v.set(cx, cy, cz).project(camera);
        const sx = (q.x + 1) / 2, sy = (1 - q.y) / 2;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      cands.push({ s, at: { x: (p.x + 1) / 2, y: (1 - p.y) / 2 }, box: [x0, y0, x1, y1], score: Math.random() + (s.chunks.length > 30 ? 0.6 : 0) });
    }
    cands.sort((a, b) => b.score - a.score);
    return cands[0] ?? null;
  }

  function startDemo() {
    const tg = pickTarget();
    if (!tg) { demoT = 1.5; return; }
    const kind = ['slice', 'slice', 'fire', 'bolt'][Math.floor(Math.random() * 4)];
    if (kind === 'slice') {
      const [x0, y0, x1, y1] = tg.box, w = x1 - x0, h = y1 - y0;
      const pts = Array.from({ length: 14 }, (_, k) => { const u = k / 13; return { x: x0 - w * 0.2 + (w * 1.4) * u, y: y0 + h * (0.72 - 0.4 * u) }; });
      sliceLine.flash(pts);
      cur.destruction.cut(pts, camera);
      spell = null;
    } else spell = { kind, t: 0, at: tg.at, len: kind === 'fire' ? 2.6 : 1.3 };
    demoT = 5.5 + Math.random() * 3.5;
  }

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (document.hidden || !cur) return;
    t += dt; cycleT += dt;
    if (!reduced) yaw += dt * 0.055; // about two minutes per turn
    const look = LOOK[maps[idx].id] ?? {};
    camera.rotation.set((look.pitch ?? 0) + Math.sin(t * 0.21) * 0.012, yaw, 0);

    // demo spell
    if (!reduced) {
      demoT -= dt;
      if (demoT <= 0 && !busy && !spell) startDemo();
      if (spell) {
        spell.t += dt;
        (spell.kind === 'fire' ? fire : lightning).setAim(spell.at);
        if (spell.t > spell.len) { fire.setAim(null); lightning.setAim(null); spell = null; }
      }
    }
    fire.update(dt);
    lightning.update(dt);
    flashEl.style.opacity = String(Math.min(0.6, lightning.flash * 0.7));
    cur.destruction.update(dt);

    // ambient motes drifting past
    if (!reduced) {
      const c = LOOK[maps[idx].id]?.motes ?? [1, 1, 1];
      const org = camera.position;
      for (let k = Math.random() < 25 * dt ? 1 : 0; k > 0; k--) {
        const a = Math.random() * 6.28, r = 6 + Math.random() * 34;
        motes.emit(org.x + Math.cos(a) * r, org.y - 1 + Math.random() * 12, org.z + Math.sin(a) * r, (Math.random() - 0.5) * 0.6, Math.random() * 0.4, (Math.random() - 0.5) * 0.6,
          5 + Math.random() * 4, 0.1 + Math.random() * 0.12, 0.05, c, c, 0.7);
      }
    }
    motes.update(dt);
    dust.update(dt);
    sliceLine.draw(null, null);

    // auto-advance, with a progress bar on the active button
    if (!reduced && !busy) {
      buttons[idx].querySelector('b').style.width = `${Math.min(100, (cycleT / CYCLE) * 100)}%`;
      if (cycleT >= CYCLE) show((idx + 1) % maps.length);
    }
    renderer.render(scene, camera);
  });

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    dust.resize(); fire.resize(); motes.resize();
  });
}
