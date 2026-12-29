import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

// The "Cinematic" look. For maps with a `cinematic` block this swaps the hand-drawn textures for real CC0 PBR
// texture sets (ambientCG: colour, normal, roughness, ambient occlusion) and lights the scene from a real sunset
// sky image (Poly Haven) so metal, glass and wet asphalt reflect something. Switching back to a lower quality puts
// every material back exactly as it was.
const SIGN = 1;
const BASE = import.meta.env?.BASE_URL ?? '/';
const loader = new THREE.TextureLoader();
const texCache = new Map();

// which hand-drawn texture (by name) becomes which photo set. rep = tiles per chunk face (null = keep the old repeat).
// tint: how much to pull the material colour toward white, since the photo already has its own colour.
const ROLES = {
  brick: { set: 'Bricks105', rep: [2, 1.5], tint: 0.5, ao: true },
  concrete: { set: 'Concrete034', rep: [1.5, 1.5], tint: 0.3 },
  metal: { set: 'Metal049A', rep: [1, 1], tint: 0.35, metal: true },
  asphalt: { set: 'Asphalt031', rep: null, tint: 0.35, rough: 0.78, ao: true },
  paving: { set: 'PavingStones138', rep: null, tint: 0.2, ao: true },
};

function load(set, kind, srgb) {
  const key = `${set}_${kind}`;
  if (texCache.has(key)) return texCache.get(key);
  const t = loader.load(`${BASE}pbr/${set}/${set}_1K-JPG_${kind}.jpg`);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  texCache.set(key, t);
  return t;
}

export function createCinematic(renderer, scene) {
  let env = null, envName = null, loading = null;
  const upgraded = new Map(); // material -> saved original values
  const shiny = new Set(); // glass / car paint that got the sky as an explicit reflection map

  function setEnvironment(cfg) {
    if (!cfg) { scene.environment = null; return; }
    if (env && envName === cfg.hdr) { scene.environment = env; return; }
    if (loading === cfg.hdr) return;
    loading = cfg.hdr;
    new RGBELoader().setDataType(THREE.FloatType).load(`${BASE}hdr/${cfg.hdr}`, (hdr) => {
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      // find the brightest spot (the sun) so the sky image can be turned to put its sun where the map's sun is
      const { data, width, height } = hdr.image;
      let best = 0, bi = 0;
      for (let i = 0; i < width * height; i++) { const l = data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]; if (l > best) { best = l; bi = i; } }
      hdr.userData.sunAzimuth = ((bi % width) / width) * Math.PI * 2; // 0..2pi around the sky image
      const pm = new THREE.PMREMGenerator(renderer);
      env?.dispose();
      env = pm.fromEquirectangular(hdr).texture;
      envName = cfg.hdr;
      pm.dispose();
      envAzimuth = hdr.userData.sunAzimuth;
      hdr.dispose();
      loading = null;
      if (active) { scene.environment = env; orient(); apply(lastCurrent, true); }
    });
  }
  let envAzimuth = 0, mapSun = null, active = false, envIntensity = 0.8;
  function orient() {
    // equirect u=0.5 looks down -z; the sun's pixel column gives its azimuth in the image, the map gives the sun's azimuth in the world
    if (!mapSun) return;
    const mapAz = Math.atan2(mapSun.z, mapSun.x); // azimuth of the map's sun, same convention as the equirect u coordinate
    const imgAz = envAzimuth - Math.PI;
    scene.environmentRotation.set(0, SIGN * (imgAz - mapAz), 0);
    scene.environmentIntensity = envIntensity;
  }

  function upgradeMaterial(m, role, tiledRepeat) {
    if (upgraded.has(m) || !m.isMeshStandardMaterial) return;
    const r = ROLES[role];
    const saved = { map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, aoMap: m.aoMap, color: m.color.clone(), roughness: m.roughness, metalness: m.metalness, normalScale: m.normalScale.clone(), envMapIntensity: m.envMapIntensity };
    upgraded.set(m, saved);
    const rep = r.rep ?? [saved.map?.repeat.x ?? 1, saved.map?.repeat.y ?? 1];
    const setRep = (t) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(rep[0], rep[1]); return c; };
    const key = (kind, srgb) => { const k = `${r.set}_${kind}_${rep}`; if (!texCache.has(k)) texCache.set(k, setRep(load(r.set, kind, srgb))); return texCache.get(k); };
    m.map = key('Color', true);
    m.normalMap = key('NormalGL', false);
    m.normalScale.set(1, 1);
    m.roughnessMap = key('Roughness', false);
    if (r.ao) { m.aoMap = key('AmbientOcclusion', false); m.aoMapIntensity = 1; }
    m.color.lerp(new THREE.Color(1, 1, 1), r.tint);
    m.roughness = r.rough ?? 1;
    if (r.metal && env) { m.envMap = env; m.envMapIntensity = 1.2; }
    m.needsUpdate = true;
  }

  function restoreAll() {
    for (const m of shiny) { m.envMap = null; m.envMapIntensity = 1; m.needsUpdate = true; }
    shiny.clear();
    for (const [m, s] of upgraded) {
      Object.assign(m, { map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, aoMap: s.aoMap, roughness: s.roughness, metalness: s.metalness, envMap: null, envMapIntensity: s.envMapIntensity });
      m.color.copy(s.color); m.normalScale.copy(s.normalScale);
      m.needsUpdate = true;
    }
    upgraded.clear();
  }

  // map: the loaded map (current), on: whether the Cinematic level is selected
  let lastCurrent = null;
  function apply(current, on) {
    lastCurrent = current;
    const cfg = current?.map?.cinematic;
    active = !!(on && cfg);
    if (!active) { restoreAll(); scene.environment = null; return; }
    envIntensity = cfg.envIntensity ?? 0.8;
    mapSun = current.light.dir;
    setEnvironment(cfg);
    if (env) { scene.environment = env; orient(); }
    if (cfg.pbr) {
      scene.traverse((o) => {
        if (!o.isMesh) return;
        for (const m of [].concat(o.material)) {
          const name = m.map?.name;
          const role = ROLES[name] ? name : null;
          if (role) upgradeMaterial(m, role);
          else if (m.isMeshStandardMaterial && !m.emissiveMap && m.metalness >= 0.25 && m.roughness <= 0.45 && env) { m.envMap = env; m.envMapIntensity = 1.5; m.needsUpdate = true; shiny.add(m); } // glass and car paint reflect the sky
        }
      });
    }
  }

  return { apply, get env() { return env; }, orient, get active() { return active; } };
}
