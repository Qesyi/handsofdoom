import * as THREE from 'three';
import { config } from './data/config.js';
import { getMap } from './data/maps/index.js';
import { LookControl } from './camera/lookControl.js';
import { loadMap } from './world/mapLoader.js';
import { initPhysics } from './physics/physicsWorld.js';
import { createMenu } from './ui/menu.js';
import { HandTracker } from './tracking/handTracker.js';
import { GestureState } from './tracking/gestures.js';
import { Game } from './game/game.js';
import { createHud } from './ui/hud.js';
import { Dust } from './fx/dust.js';
import { createPost } from './fx/post.js';
import { createCinematic } from './fx/cinematic.js';
import { Shake } from './fx/shake.js';
import { createSound } from './fx/sound.js';
import { config as cfg } from './data/config.js';
import { createDebugOverlay } from './ui/debugOverlay.js';
import { StrokeRecorder, handToScreen } from './slice/strokeRecorder.js';
import { createSliceLine } from './slice/sliceLine.js';
import { bindMouseSlice } from './input/mouseFallback.js';
import { tipOf, flameTipOf } from './tracking/gestures.js';
import { Fire } from './spells/fire.js';
import { Lightning } from './spells/lightning.js';
import { Earthquake } from './spells/earthquake.js';
import { Telekinesis } from './spells/telekinesis.js';
import { ComboTracker } from './spells/combo.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; // keeps colours true but stops bright spots clipping
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);

await initPhysics(); // loads the physics engine (wasm) before anything is built

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(config.camera.fov, innerWidth / innerHeight, 0.1, 400);
const post = createPost(renderer, scene, camera);
const cinematic = createCinematic(renderer, scene);
let current = null;
const refreshLook = () => cinematic.apply(current, post.level === 'cinematic');
post.onChange(refreshLook);
const look = new LookControl(camera);
look.bindMouse(renderer.domElement);

const game = new Game();
const dust = new Dust(scene, camera);
const fire = new Fire(scene, camera);
const lightning = new Lightning(scene, camera);
const quake = new Earthquake(camera);
const tk = new Telekinesis(scene, camera);
const combo = new ComboTracker();
let fovKick = 0; // degrees: the view punches out briefly on big cuts
const shake = new Shake();
const sound = createSound();
// Browsers block audio until the user interacts: any click or key press unlocks it.
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => sound.unlock(), { capture: true });
addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'm') sound.toggleMute(); });
const SIGN_ICONS = { rock: '\u{1F918}', fist: '\u270A', open: '\u{1F590}', flame: '\u270C', bolt: '3', pinch: '\u{1F90F}' };
const SKILLS = Object.keys(cfg.skills.combos);
let active = cfg.skills.start;
let mapId = 'village', mode = 'sandbox';
function startMap(id, newMode = mode) {
  current?.dispose();
  mapId = id; mode = newMode;
  current = loadMap(getMap(id), scene, camera, renderer);
  post.setLight(current.light.dir, current.light.color, current.light.rays);
  refreshLook();
  look.yaw = 0;
  look.pitch = 0;
  look.apply();
  dust.clear();
  shake.clear();
  // hard landings: dust, a thud, and a little rumble that fades with distance
  current.destruction.physics.onImpact = (pos, strength, color, radius) => {
    // bigger, faster pieces throw up more dust
    dust.emit(pos, color, Math.min(9, 2 + Math.floor(strength / 3) + Math.round(radius)), Math.min(2, strength / 8 + radius * 0.25));
    sound.impact(strength);
    const dist = Math.hypot(pos.x - camera.position.x, pos.z - camera.position.z);
    shake.add(cfg.fx.shake.impact * Math.min(1, strength / 12) / (1 + dist / 25));
  };
  fire.bind(current.destruction, current.heightAt);
  lightning.bind(current.destruction, current.heightAt, fire);
  quake.bind(current.destruction, current.heightAt, dust);
  tk.bind(current.destruction, current.heightAt);
  combo.reset();
  sound.psychic(false);
  setSkill(cfg.skills.start, true);
  renderer.compile(scene, camera); // build shaders now, not on the first frame
  game.start(id, mode);
  hud.resetScore();
  hud.hideResults();
  hud.setRestartVisible(true);
  const debug = location.search.includes('debug') ? '&debug' : '';
  history.replaceState(null, '', `?map=${id}&mode=${mode}${debug}`);
}
const restart = () => { menu.hide(); startMap(mapId, mode); };

const hud = createHud({ onRestart: restart, onMenu: () => menu.show() });
const menu = createMenu(startMap, new URLSearchParams(location.search).get('mode') === 'timed' ? 'timed' : 'sandbox', { toggleMute: () => sound.toggleMute(), isMuted: () => sound.isMuted(), homeUrl: 'index.html', cycleQuality: () => post.cycle(), getQuality: () => post.quality.label });
const requested = new URLSearchParams(location.search).get('map');
if (requested) { startMap(requested, menu.getMode()); menu.hide(); } else startMap('village', menu.getMode()); // village renders behind the menu
addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) restart(); });

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  dust.resize();
  fire.resize();
  tk.resize();
  renderer.setSize(innerWidth, innerHeight);
  post.setSize(innerWidth, innerHeight);
});

// --- Hand tracking (starts on a button click, because browsers require a user action for the camera) ---
const tracker = new HandTracker();
const gestures = { Left: new GestureState(), Right: new GestureState() };
const overlay = createDebugOverlay();
const trackBtn = document.createElement('button');
trackBtn.textContent = 'Enable hand tracking';
Object.assign(trackBtn.style, { position: 'fixed', top: '54px', right: '12px', zIndex: 5, padding: '8px 14px', borderRadius: '10px',
  border: 0, background: 'rgba(0,0,0,.45)', color: '#fff', font: '14px system-ui,sans-serif', cursor: 'pointer' });
trackBtn.addEventListener('click', async () => {
  trackBtn.disabled = true; trackBtn.textContent = 'Starting camera...';
  try {
    await tracker.start();
    overlay.setVisible(true);
    trackBtn.textContent = 'Hand tracking on (H: overlay)';
  } catch (e) {
    console.error(e);
    trackBtn.disabled = false;
    trackBtn.textContent = 'Camera/model failed: retry';
  }
});
document.body.appendChild(trackBtn);
addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'h') overlay.toggle(); });

// --- Slice line: pinch (or right-mouse) draws a blade line, releasing it fires the slice ---
const recorder = new StrokeRecorder();
const sliceLine = createSliceLine();
let lastSlice = null;
let pinchSide = null; // which hand is drawing
let cursor = null;
function fireSlice(stroke) {
  if (!stroke) return;
  lastSlice = stroke;
  sliceLine.flash(stroke);
  document.dispatchEvent(new CustomEvent('slice', { detail: stroke }));
}
bindMouseSlice(renderer.domElement, {
  onBegin: (x, y) => recorder.begin(x, y),
  onMove: (x, y) => { recorder.add(x, y); cursor = { x, y }; },
  onEnd: () => { fireSlice(recorder.end()); cursor = null; },
});

function updatePinchSlice() {
  if (combo.locked) { if (recorder.active) recorder.cancel(); pinchSide = null; cursor = null; return; } // mid-combo: no slicing
  const pinching = tracker.hands.filter((h) => gestures[h.side].state === 'pinch');
  const hand = pinching.find((h) => h.side === pinchSide) ?? pinching[0];
  if (hand) {
    const p = handToScreen(tipOf(hand.points));
    if (!recorder.active) recorder.begin(p.x, p.y);
    else recorder.add(p.x, p.y);
    pinchSide = hand.side;
    cursor = p;
    return;
  }
  if (pinchSide) {
    // Pinch ended: fire only if the hand opened. A fist or lost tracking cancels the slice.
    const g = gestures[pinchSide];
    const seen = tracker.hands.some((h) => h.side === pinchSide);
    if (seen && g.state === 'open') fireSlice(recorder.end()); else recorder.cancel();
    pinchSide = null;
    cursor = null;
  }
}

// --- Spells: slice is always on. One spell is the "active skill" (bottom right); a sign combo switches it,
// and every spell is cast with the same sign (two fingers up). Keys 1-4 pick the skill, hold F to cast with the mouse. ---
function setSkill(name, silent = false) {
  if (active !== name) { fire.setAim(null); lightning.setAim(null); }
  active = name;
  if (!silent) sound.skill();
}
fire.onCrackle = () => sound.crackle();
const keys = { f: false }; // hold F to cast the active skill, aiming with the mouse
let mouse = { x: 0.5, y: 0.5 };
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k in keys && !e.repeat) keys[k] = true;
  if (/^[1-4]$/.test(k) && !e.repeat) setSkill(SKILLS[Number(k) - 1]);
});
addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); if (k in keys) keys[k] = false; });
addEventListener('blur', () => { keys.f = false; });
addEventListener('pointermove', (e) => { mouse = { x: e.clientX / innerWidth, y: e.clientY / innerHeight }; });
// Screen point a spell sign is aiming at, or null. tipFn picks the fingertip that aims.
function signAim(sign, tipFn, key) {
  if (menu.isOpen() || game.state !== 'playing' || combo.locked) return null;
  const hand = tracker.hands.find((h) => gestures[h.side].state === sign);
  if (hand) return handToScreen(tipFn(hand.points));
  return keys[key] ? mouse : null;
}
const castAim = () => signAim(cfg.skills.castSign, flameTipOf, 'f');
let wasCasting = false;
let wasSpraying = false;
lightning.onStrike = (n) => sound.lightning(n);
quake.onStart = () => { sound.quake(); fovKick = Math.max(fovKick, 5); };
quake.shake = (a) => shake.add(a);
tk.onGrab = (on) => sound.psychic(on);
tk.onThrow = (n) => sound.whoosh(n);
document.addEventListener('spellshake', (e) => shake.add(e.detail));

document.addEventListener('slice', (e) => {
  if (menu.isOpen() || game.state !== 'playing') return; // no cutting behind the menu or after time is up
  sound.slash(e.detail.reduce((len, p, i, a) => (i ? len + Math.hypot(p.x - a[i - 1].x, p.y - a[i - 1].y) : 0), 0));
  current?.destruction.cut(e.detail, camera);
});
document.addEventListener('destroyed', (e) => {
  const d = e.detail;
  const r = game.onDestroyed(d);
  if (r) { hud.popup(d.at, r); sound.ping(r.chain); }
  const sk = cfg.fx.shake;
  shake.add(Math.min(sk.maxCut, sk.cut + d.count * sk.perChunk));
  sound.crack(d.count);
  const bigness = Math.min(2, d.count / 25); // 0 small .. 2 huge
  for (const { pos, color } of d.released) dust.emit(pos, color, 3 + Math.round(bigness * 2), 0.8 + 0.5 * bigness);
  if (post.quality.smoke && bigness > 0.4 && d.released.length) dust.emitSmoke(d.released[0].pos, d.released[0].color, 2 + Math.round(bigness * 3));
  fovKick = Math.max(fovKick, Math.min(1, d.count / 40) * cfg.fx.fovKick);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  tracker.update();
  const seen = new Set();
  for (const h of tracker.hands) { gestures[h.side].update(h.points); seen.add(h.side); }
  for (const side of ['Left', 'Right']) if (!seen.has(side)) gestures[side].reset();
  // skill combo: while a sequence is under way, turning, slicing and spells are paused
  const live = menu.isOpen() || game.state !== 'playing';
  const comboStates = {};
  for (const h of tracker.hands) comboStates[h.side] = gestures[h.side].state;
  if (live) combo.reset();
  else { const got = combo.update(dt, comboStates); if (got) setSkill(got); }
  look.updateFromHands(combo.locked ? [] : tracker.hands, gestures);
  look.shake = shake.update(dt);
  look.apply();
  dust.update(dt);
  updatePinchSlice();
  const cast = castAim();
  const aim = active === 'fire' ? cast : null;
  fire.setAim(aim);
  fire.update(dt);
  const boltAim = active === 'lightning' ? cast : null;
  lightning.setAim(boltAim);
  lightning.update(dt);
  const tkAim = active === 'telekinesis' ? cast : null;
  tk.update(dt, tkAim);
  if (cast && !wasCasting && active === 'earthquake') quake.trigger(); // one blast per cast, then the cooldown
  wasCasting = !!cast;
  quake.update(dt);
  hud.setSeals(combo.matched.map((s) => SIGN_ICONS[s] ?? '?'), 3, combo.active, combo.failed > 0);
  hud.setSkill(cfg.skills.info[active], active === 'earthquake' ? quake.charge : null);
  hud.setHeld(tk.heldCount);
  hud.setFlash(lightning.flash * cfg.lightning.flash * 1.4);
  if (!!aim !== wasSpraying) { wasSpraying = !!aim; sound.flame(wasSpraying); }
  const burnPts = fire.takePoints();
  if (burnPts && !menu.isOpen()) game.addPoints(burnPts);
  hud.setBurn(fire.burningCount > 0 && game.state === 'playing' ? Math.round(fire.rate) : null);
  fovKick *= Math.exp(-7 * dt);
  const fov = config.camera.fov + fovKick;
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const spell = aim ? [aim, 'rgba(255,150,50,.9)'] : boltAim ? [boltAim, 'rgba(150,175,255,.95)'] : tkAim ? [tkAim, 'rgba(110,240,208,.95)'] : null;
  sliceLine.draw(recorder.active ? recorder.points : null, recorder.active ? cursor : (spell ? spell[0] : cursor), recorder.active || !spell ? null : spell[1]);
  overlay.draw(tracker.video, tracker.hands, gestures, tracker.fps);
  current?.destruction.update(dt);
  if (!menu.isOpen()) game.update(dt);
  if (game.justEnded) { hud.showResults(game); sound.chime(); }
  hud.update(game, dt);
  post.render(dt, post.quality.haze ? fire.heatPoints() : null);
});

if (new URLSearchParams(location.search).has('debug')) window.__game = { post, cinematic, game, fire, lightning, quake, tk, combo, dust, shake, sound, recorder, get lastSlice() { return lastSlice; }, tracker, gestures, look, scene, camera, renderer, startMap, get current() { return current; } };
