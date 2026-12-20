import * as THREE from 'three';
import { mat, chunk, boxGrid, cylStack, group, door, flat } from './prefabs.js';
import { tex } from './textures.js';

// Objects for the moonlit mountain map.
const t = tex;
const M = {
  logWall: mat(0x8a5a33, { map: t.planks() }), plank: mat(0xb48a58, { map: t.planks() }),
  shingle: mat(0x4a3c3a, { map: t.shingle() }), shingleRed: mat(0x8a3a30, { map: t.shingle() }),
  snow: mat(0xf1f5fa, { map: t.snow() }), snowBlue: mat(0xcfdcec, { map: t.snow() }),
  stone: mat(0x8f939a, { map: t.stone(), flatShading: true }), stoneDark: mat(0x62666e, { map: t.stone(), flatShading: true }),
  pineDark: mat(0x1c4a38, { flatShading: true }), pineMid: mat(0x6f9a8a, { flatShading: true }),
  trunk: mat(0x5a3d28), birch: mat(0xe8e4da), leaf: mat(0x7fa86a, { flatShading: true }), leaf2: mat(0xc9a64a, { flatShading: true }),
  dead: mat(0x4a3b33),
  glow: mat(0xffd9a0, { emissive: 0xffb050, emissiveIntensity: 1.5 }),
  fire: mat(0xff8a2a, { emissive: 0xff6a10, emissiveIntensity: 1.8 }),
  ice: mat(0x9fd8ff, { emissive: 0x4aa0ff, emissiveIntensity: 0.7, roughness: 0.15, metalness: 0.2, flatShading: true }),
  vermilion: mat(0xc63a2c, { map: t.planks() }), black: mat(0x2b2523),
  tentA: mat(0xd9702a), tentB: mat(0x2f7fb8), tentC: mat(0x4f9a4a), tentD: mat(0xb8402f),
  carrot: mat(0xf08a2a), coal: mat(0x1b1b1b), scarf: mat(0xc83a3a),
};
const pickM = (arr) => () => arr[Math.floor(Math.random() * arr.length)];

// a wooden house with a steep snow-covered roof, glowing windows and a stone chimney
function chalet(w, h, d, nx, ny, nz, roofR, roofH) {
  return group((g) => {
    boxGrid(g, w, h, d, nx, ny, nz, M.logWall, 0, 0, 0);
    chunk(g, new THREE.ConeGeometry(roofR, roofH, 4), M.shingle, 0, h + roofH / 2, 0, Math.PI / 4);
    const capH = roofH * 0.55, capR = (roofR / roofH) * capH * 1.08;
    chunk(g, new THREE.ConeGeometry(capR, capH, 4), M.snow, 0, h + roofH + 0.04 - capH / 2, 0, Math.PI / 4);
    boxGrid(g, 0.7, 1.8, 0.7, 1, 2, 1, M.stone, w * 0.28, h - 0.6, -d * 0.2);
    flat(g, 0.85, 0.85, 0.08, M.glow, -w * 0.25, h * 0.55, d / 2 + 0.03);
    flat(g, 0.85, 0.85, 0.08, M.glow, w * 0.25, h * 0.55, d / 2 + 0.03);
    door(g, 0.85, d / 2 + 0.02);
  });
}

export const mountainPrefabs = {
  chalet: chalet(5, 2.8, 4, 3, 2, 3, 4.1, 2.4),
  lodge: group((g) => {
    boxGrid(g, 9, 3.2, 5.4, 5, 2, 3, M.logWall, 0, 0, 0);
    chunk(g, new THREE.ConeGeometry(3.6, 2.4, 4), M.shingleRed, -2.25, 4.4, 0, Math.PI / 4);
    chunk(g, new THREE.ConeGeometry(3.6, 2.4, 4), M.shingleRed, 2.25, 4.4, 0, Math.PI / 4);
    chunk(g, new THREE.ConeGeometry(3.2, 1.2, 4), M.snow, -2.25, 5.0, 0, Math.PI / 4);
    chunk(g, new THREE.ConeGeometry(3.2, 1.2, 4), M.snow, 2.25, 5.0, 0, Math.PI / 4);
    boxGrid(g, 0.9, 2.2, 0.9, 1, 2, 1, M.stone, 3.2, 3.2, -1.4);
    for (const x of [-3, -1, 1, 3]) flat(g, 0.9, 0.9, 0.08, M.glow, x, 1.7, 2.73);
    door(g, 0.95, 2.72);
  }),
  watchtower: group((g) => {
    for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) boxGrid(g, 0.35, 6, 0.35, 1, 3, 1, M.logWall, x, 0, z);
    boxGrid(g, 3.2, 0.3, 3.2, 2, 1, 2, M.plank, 0, 6, 0);
    boxGrid(g, 2.4, 1.9, 2.4, 2, 2, 2, M.logWall, 0, 6.3, 0);
    chunk(g, new THREE.ConeGeometry(2.1, 1.4, 4), M.shingle, 0, 8.9, 0, Math.PI / 4);
    flat(g, 0.7, 0.7, 0.08, M.glow, 0, 7.2, 1.23);
  }),
  pagoda: group((g) => {
    const tiers = [5, 4.2, 3.4, 2.6];
    tiers.forEach((w, i) => {
      const y = i * 2.0;
      boxGrid(g, w, 1.6, w, 2, 1, 2, i % 2 ? M.vermilion : M.plank, 0, y, 0);
      boxGrid(g, w + 1.6, 0.4, w + 1.6, 2, 1, 2, M.shingle, 0, y + 1.6, 0);
      flat(g, 0.7, 0.7, 0.08, M.glow, 0, y + 0.8, w / 2 + 0.03);
    });
    cylStack(g, 0.03, 0.15, 1.6, 1, 6, M.black, 0, 8.0, 0);
  }),
  shrineGate: group((g) => {
    for (const x of [-2, 2]) cylStack(g, 0.3, 0.36, 4.5, 2, 8, M.vermilion, x, 0, 0);
    boxGrid(g, 5, 0.25, 0.3, 3, 1, 1, M.vermilion, 0, 3.3, 0);
    boxGrid(g, 6.4, 0.4, 0.5, 3, 1, 1, M.vermilion, 0, 4.2, 0);
    boxGrid(g, 7.4, 0.3, 0.7, 3, 1, 1, M.black, 0, 4.6, 0);
  }),
  tent: group((g) => {
    chunk(g, new THREE.ConeGeometry(1.7, 1.9, 4), pickM([M.tentA, M.tentB, M.tentC, M.tentD]), 0, 0.95, 0, Math.PI / 4);
    boxGrid(g, 0.9, 0.9, 0.5, 1, 1, 1, M.black, 0, 0, 1.0);
  }),
  lanternPost: group((g) => {
    cylStack(g, 0.07, 0.1, 2.6, 2, 6, M.trunk, 0, 0, 0);
    boxGrid(g, 0.42, 0.5, 0.42, 1, 1, 1, M.glow, 0, 2.6, 0);
    chunk(g, new THREE.ConeGeometry(0.4, 0.3, 4), M.black, 0, 3.25, 0, Math.PI / 4);
  }),
  bonfire: group((g) => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      chunk(g, new THREE.DodecahedronGeometry(0.3, 0), M.stoneDark, Math.cos(a) * 0.8, 0.28, Math.sin(a) * 0.8);
    }
    boxGrid(g, 1.4, 0.22, 0.22, 2, 1, 1, M.logWall, 0, 0.05, 0);
    boxGrid(g, 0.22, 0.22, 1.4, 1, 1, 2, M.logWall, 0, 0.27, 0);
    chunk(g, new THREE.ConeGeometry(0.4, 0.9, 6), M.fire, 0, 0.7, 0);
  }),
  woodpile: group((g) => {
    boxGrid(g, 2.4, 0.4, 1.6, 6, 1, 1, M.logWall, 0, 0, 0);
    boxGrid(g, 2.0, 0.4, 1.6, 5, 1, 1, M.plank, 0, 0.4, 0);
    boxGrid(g, 1.4, 0.4, 1.6, 3, 1, 1, M.logWall, 0, 0.8, 0);
  }),
  snowman: group((g) => {
    chunk(g, new THREE.SphereGeometry(0.7, 10, 8), M.snow, 0, 0.7, 0);
    chunk(g, new THREE.SphereGeometry(0.5, 10, 8), M.snow, 0, 1.7, 0);
    chunk(g, new THREE.SphereGeometry(0.35, 10, 8), M.snow, 0, 2.45, 0);
    chunk(g, new THREE.ConeGeometry(0.07, 0.4, 5).rotateX(Math.PI / 2), M.carrot, 0, 2.45, 0.45);
    boxGrid(g, 0.5, 0.3, 0.5, 1, 1, 1, M.coal, 0, 2.75, 0);
  }),
  cairn: group((g) => {
    [[0.7, 0.35], [0.55, 0.9], [0.42, 1.35], [0.3, 1.7]].forEach(([r, y], i) => {
      chunk(g, new THREE.DodecahedronGeometry(r, 0).scale(1, 0.6, 1), i % 2 ? M.stone : M.stoneDark, 0, y - 0.1, 0);
    });
  }),
  boulder: group((g) => {
    chunk(g, new THREE.DodecahedronGeometry(1.5, 0), M.stone, 0, 1.1, 0);
    chunk(g, new THREE.DodecahedronGeometry(0.95, 0), M.stoneDark, 1.5, 0.6, 0.3);
    chunk(g, new THREE.DodecahedronGeometry(0.9, 0).scale(1.3, 0.5, 1.3), M.snow, -0.1, 2.3, 0);
  }),
  stoneWall: group((g) => {
    boxGrid(g, 6, 1.1, 0.7, 6, 2, 1, M.stone, 0, 0, 0);
    boxGrid(g, 6.1, 0.2, 0.8, 3, 1, 1, M.snow, 0, 1.1, 0);
  }),
  snowPine: group((g) => {
    cylStack(g, 0.2, 0.3, 2, 2, 6, M.trunk, 0, 0, 0);
    cylStack(g, 0.02, 1.6, 2.4, 1, 7, M.pineDark, 0, 1.6, 0);
    cylStack(g, 0.02, 1.25, 2.2, 1, 7, M.pineMid, 0, 3.1, 0);
    cylStack(g, 0.02, 0.85, 2, 1, 7, M.snow, 0, 4.5, 0);
  }),
  birch: group((g) => {
    cylStack(g, 0.12, 0.17, 3.2, 2, 6, M.birch, 0, 0, 0);
    chunk(g, new THREE.IcosahedronGeometry(1.1, 0), pickM([M.leaf, M.leaf2]), 0, 3.5, 0);
    chunk(g, new THREE.IcosahedronGeometry(0.75, 0), pickM([M.leaf, M.leaf2]), 0.7, 4.2, 0.2);
  }),
  deadTree: group((g) => {
    cylStack(g, 0.1, 0.22, 3.4, 2, 6, M.dead, 0, 0, 0);
    boxGrid(g, 1.3, 0.1, 0.1, 1, 1, 1, M.dead, 0.55, 2.5, 0);
    boxGrid(g, 0.1, 0.1, 1.1, 1, 1, 1, M.dead, 0, 3.0, -0.5);
    boxGrid(g, 0.9, 0.09, 0.09, 1, 1, 1, M.dead, -0.4, 3.3, 0);
  }),
  iceCrystal: group((g) => {
    chunk(g, new THREE.ConeGeometry(0.45, 2.6, 5), M.ice, 0, 1.3, 0);
    chunk(g, new THREE.ConeGeometry(0.4, 1.7, 5), M.ice, 0.55, 0.85, 0.1);
    chunk(g, new THREE.ConeGeometry(0.35, 1.3, 5), M.ice, -0.5, 0.65, -0.1);
  }),
};
