import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Post-processing: bloom, heat haze over flames, god rays from the sun/moon and a cinematic finish.
// Three quality levels. "low" skips the composer entirely (the plain renderer, as before).
export const QUALITY = {
  low: { label: 'Low', post: false, smoke: false },
  medium: { label: 'Medium', post: true, bloom: 0.26, bloomScale: 0.5, haze: true, rays: 0, smoke: true },
  high: { label: 'High', post: true, bloom: 0.36, bloomScale: 0.75, haze: true, rays: 1, smoke: true },
  cinematic: { label: 'Cinematic', post: true, bloom: 0.4, bloomScale: 0.75, haze: true, rays: 1.2, smoke: true, ao: true, blur: true, grain: 0.02, aces: true },
};
export const QUALITY_ORDER = ['low', 'medium', 'high', 'cinematic'];
const KEY = 'hod.quality';
const MAX_HEAT = 8;

const FX = {
  uniforms: {
    tDiffuse: { value: null },
    uSun: { value: new THREE.Vector2(0.5, 0.5) },
    uSunCol: { value: new THREE.Color(1, 0.8, 0.5) },
    uRays: { value: 0 },
    uHeat: { value: Array.from({ length: MAX_HEAT }, () => new THREE.Vector3()) },
    uHeatN: { value: 0 },
    uTime: { value: 0 },
    uAspect: { value: 1 },
    uBlur: { value: new THREE.Vector2() },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 uSun; uniform vec3 uSunCol; uniform float uRays;
    uniform vec3 uHeat[${MAX_HEAT}]; uniform int uHeatN; uniform float uTime; uniform float uAspect; uniform vec2 uBlur;
    varying vec2 vUv;
    void main(){
      vec2 uv = vUv;
      // heat haze: wobble the picture above each hot spot
      for (int i = 0; i < ${MAX_HEAT}; i++) {
        if (i >= uHeatN) break;
        vec3 h = uHeat[i];
        vec2 d = (uv - h.xy) * vec2(uAspect, 1.0);
        d.y *= d.y > 0.0 ? 0.45 : 1.6; // taller above the flame than below
        float f = smoothstep(h.z, 0.0, length(d));
        uv += f * 0.0018 * vec2(sin(uv.y * 85.0 + uTime * 8.0), cos(uv.x * 65.0 + uTime * 6.0 + uv.y * 20.0));
      }
      vec4 col = texture2D(tDiffuse, uv);
      // camera motion blur: smear along the screen-space turn of the last frame
      if (dot(uBlur, uBlur) > 1e-8) {
        vec4 sum = col;
        for (int i = 1; i < 8; i++) sum += texture2D(tDiffuse, uv - uBlur * (float(i) / 7.0));
        col = sum / 8.0;
      }
      // god rays: smear the very bright pixels (sun disc, lit glass) toward the sun, buildings block them
      if (uRays > 0.0) {
        vec2 dir = (uSun - vUv) / 28.0;
        vec2 p = vUv + dir * (fract(sin(dot(vUv, vec2(12.9898, 78.233))) * 43758.5453) - 0.5); float illum = 0.0; float decay = 1.0;
        for (int i = 0; i < 28; i++) {
          p += dir;
          vec3 s = texture2D(tDiffuse, p).rgb;
          illum += max(0.0, dot(s, vec3(0.3, 0.59, 0.11)) - 1.4) * decay;
          decay *= 0.955;
        }
        float near = 1.0 - smoothstep(0.0, 1.2, length((uSun - vUv) * vec2(uAspect, 1.0)));
        col.rgb += uSunCol * illum * uRays * 0.03 * (0.35 + 0.65 * near);
      }
      gl_FragColor = col;
    }`,
};

const FINISH = {
  uniforms: { tDiffuse: { value: null }, uAspect: { value: 1 }, uGrain: { value: 0 }, uTime: { value: 0 } },
  vertexShader: FX.vertexShader,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uAspect; uniform float uGrain; uniform float uTime; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0);
      float v = smoothstep(1.05, 0.25, length(q) * 1.15);
      c.rgb *= mix(0.62, 1.0, v);           // vignette
      float l = dot(c.rgb, vec3(0.3, 0.59, 0.11));
      c.rgb = mix(vec3(l), c.rgb, 1.08);    // a touch more colour
      c.rgb += (fract(sin(dot(vUv * 1000.0 + fract(uTime) * 100.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * uGrain; // film grain
      gl_FragColor = c;
    }`,
};

export function createPost(renderer, scene, camera) {
  let level = 'medium';
  try { const s = localStorage.getItem(KEY); if (QUALITY[s]) level = s; } catch { /* storage may be blocked */ }

  let composer = null, bloom = null, fx = null, finish = null, gtao = null;
  const prevFwd = new THREE.Vector3(0, 0, -1), fwd = new THREE.Vector3(), blurV = new THREE.Vector3();
  const listeners = [];
  const size = new THREE.Vector2();
  const v = new THREE.Vector3();
  const sunDir = new THREE.Vector3(0, 1, 0), sunCol = new THREE.Color(1, 0.8, 0.5);
  let raysScale = 1, time = 0;

  function build() {
    composer?.dispose();
    renderer.getDrawingBufferSize(size);
    const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, target);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(innerWidth, innerHeight);
    composer.addPass(new RenderPass(scene, camera));
    if (QUALITY[level].ao) {
      gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
      gtao.output = GTAOPass.OUTPUT.Default;
      gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 2, scale: 1.1, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
      gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
      gtao.blendIntensity = 0.9;
      composer.addPass(gtao);
    } else gtao = null;
    fx = new ShaderPass(FX);
    composer.addPass(fx);
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.4, 0.5, 1.0);
    composer.addPass(bloom);
    finish = new ShaderPass(FINISH);
    composer.addPass(finish);
    composer.addPass(new OutputPass());
    apply();
  }

  function apply() {
    const q = QUALITY[level];
    if (!composer) return;
    bloom.strength = q.bloom;
    bloom.resolution.set(innerWidth * q.bloomScale, innerHeight * q.bloomScale);
    bloom.setSize(innerWidth * q.bloomScale, innerHeight * q.bloomScale);
    fx.uniforms.uRays.value = q.rays * raysScale;
  }

  function setQuality(l) {
    if (!QUALITY[l]) return level;
    level = l;
    try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
    // toneMapping: Cinematic uses the filmic ACES curve, the others keep the colour-true neutral one
    renderer.toneMapping = QUALITY[l].aces ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping;
    renderer.toneMappingExposure = QUALITY[l].aces ? 0.95 : 1.05;
    if (QUALITY[l].post) build(); else { composer?.dispose(); composer = null; }
    for (const f of listeners) f(l);
    return level;
  }

  // called when a map loads: where the light source is (unit vector from the player), its colour, how strong its rays are
  function setLight(dir, color, rays = 1) {
    sunDir.copy(dir).normalize();
    sunCol.set(color);
    raysScale = rays;
    if (fx) { fx.uniforms.uSunCol.value.copy(sunCol); }
    apply();
  }

  // heat: array of { x, y, z, h } world points with a rough height in metres
  function render(dt, heat) {
    if (!composer) { renderer.render(scene, camera); return; }
    time += dt;
    const q = QUALITY[level], u = fx.uniforms;
    u.uTime.value = finish.uniforms.uTime.value = time;
    finish.uniforms.uGrain.value = q.grain ?? 0;
    if (q.blur) {
      camera.getWorldDirection(fwd);
      blurV.copy(prevFwd).multiplyScalar(10).add(camera.position).project(camera); // where last frame's view centre is now
      u.uBlur.value.set(blurV.x * 0.5, blurV.y * 0.5).multiplyScalar(0.8).clampLength(0, 0.05);
      prevFwd.copy(fwd);
    } else u.uBlur.value.set(0, 0);
    u.uAspect.value = finish.uniforms.uAspect.value = innerWidth / innerHeight;
    u.uSunCol.value.copy(sunCol);
    // sun on screen
    v.copy(sunDir).multiplyScalar(100).add(camera.position);
    const front = sunDir.dot(camera.getWorldDirection(new THREE.Vector3())) > 0.05;
    v.project(camera);
    u.uSun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
    u.uRays.value = front ? q.rays * raysScale : 0;
    // heat haze spots
    let n = 0;
    if (q.haze && heat?.length) {
      const step = Math.max(1, Math.ceil(heat.length / MAX_HEAT));
      const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
      for (let i = 0; i < heat.length && n < MAX_HEAT; i += step) {
        const p = heat[i];
        v.set(p.x, p.y, p.z);
        const dist = v.distanceTo(camera.position);
        v.project(camera);
        if (v.z > 1 || Math.abs(v.x) > 1.3 || Math.abs(v.y) > 1.3) continue;
        u.uHeat.value[n++].set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, Math.min(0.2, 0.7 * (p.h ?? 2.2) / (2 * dist * tanHalf)));
      }
    }
    u.uHeatN.value = n;
    composer.render(dt);
  }

  function setSize(w, h) {
    if (!composer) return;
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    apply();
  }

  setQuality(level);
  return {
    render, setSize, setQuality, setLight, onChange: (f) => listeners.push(f),
    get level() { return level; },
    get quality() { return QUALITY[level]; },
    cycle() { return setQuality(QUALITY_ORDER[(QUALITY_ORDER.indexOf(level) + 1) % QUALITY_ORDER.length]); },
  };
}
