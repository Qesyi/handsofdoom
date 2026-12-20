import * as THREE from 'three';
import { mat, chunk, boxGrid, cylStack, group, door, flat } from './prefabs.js';
import { tex } from './textures.js';

// Objects for the sunset city map. Each factory returns a Group on the ground at the origin, door towards +z.
const t = tex;
const pick = (arr) => () => arr[Math.floor(Math.random() * arr.length)];
// lit windows glow (emissive map), unlit ones are plain glass. Four lit patterns so buildings look lived in.
const win = (color) => mat(color, { map: t.windows(false), roughness: 0.35, metalness: 0.3 });
const glow = (color, v) => mat(color, { map: t.windows(false, v), emissive: 0xffffff, emissiveMap: t.windows(true, v), emissiveIntensity: 0.85, roughness: 0.4, metalness: 0.2 });
const M = {
  glassBlue: win(0x7aa7cf), glassTeal: win(0x58a3a0),
  glowBlue: [0, 1, 2, 3].map((v) => glow(0x6f94bd, v)), glowDark: [0, 1, 2, 3].map((v) => glow(0x3b4a66, v)),
  concrete: mat(0xbdb9b0, { map: t.concrete() }), concreteDark: mat(0x8b8984, { map: t.concrete() }),
  brickRed: mat(0xb2563f, { map: t.brick() }), brickYellow: mat(0xd9b46a, { map: t.brick() }),
  metal: mat(0x9aa3ab, { map: t.metal(), metalness: 0.5, roughness: 0.5 }), metalDark: mat(0x3d434a, { metalness: 0.4, roughness: 0.6 }),
  roofTar: mat(0x4a4540, { map: t.concrete() }),
  shopA: mat(0xe6d3b0, { map: t.concrete() }), shopB: mat(0xb9d0c2, { map: t.concrete() }), shopC: mat(0xe7b6a4, { map: t.concrete() }),
  awnA: mat(0xd2443a), awnB: mat(0x3f7fbf), awnC: mat(0xe8b83a),
  sign: mat(0xf3efe3, { emissive: 0xffd9a0, emissiveIntensity: 0.55 }),
  lamp: mat(0xfff0c8, { emissive: 0xffc870, emissiveIntensity: 1.3 }),
  tank: mat(0xc9c1b4, { map: t.metal() }), steel: mat(0x6c747c, { map: t.metal(), metalness: 0.6, roughness: 0.45 }),
  crane: mat(0xe6b52a, { metalness: 0.3, roughness: 0.6 }),
  hedge: mat(0x2f6b3c, { flatShading: true }), wood: mat(0x6b4a2b, { map: t.planks() }), bench: mat(0x8a6038, { map: t.planks() }),
  tyre: mat(0x1d1f22), carGlass: mat(0x1f2a33, { metalness: 0.6, roughness: 0.2 }),
  hydrant: mat(0xcf3a2e), dump: mat(0x2f6a4a, { map: t.metal() }),
  board: [mat(0xe8574a, { emissive: 0xff8a70, emissiveIntensity: 0.35 }), mat(0x3a8fd1, { emissive: 0x7fc4ff, emissiveIntensity: 0.35 }), mat(0xf0c43c, { emissive: 0xffe08a, emissiveIntensity: 0.35 })],
  green: mat(0x2e8f55, { emissive: 0x2e8f55, emissiveIntensity: 0.9 }), red: mat(0xd43b3b, { emissive: 0xd43b3b, emissiveIntensity: 0.9 }),
};

// a tall glass tower with a crown and antenna
const skyscraper = (mats) => group((g) => {
  boxGrid(g, 5, 16, 5, 3, 6, 3, mats, 0, 0, 0);
  boxGrid(g, 3, 1.2, 3, 2, 1, 2, M.metal, 0, 16, 0);
  cylStack(g, 0.05, 0.14, 3.2, 1, 5, M.metal, 0, 17.2, 0);
});

// a long run of car colours
const car = (color) => group((g) => {
  const body = mat(color, { metalness: 0.5, roughness: 0.35 });
  boxGrid(g, 2.7, 0.55, 1.25, 2, 1, 1, body, 0, 0.3, 0);
  boxGrid(g, 1.5, 0.5, 1.1, 1, 1, 1, M.carGlass, -0.1, 0.85, 0);
  for (const x of [-0.85, 0.85]) for (const z of [-0.62, 0.62]) {
    chunk(g, new THREE.CylinderGeometry(0.32, 0.32, 0.26, 10).rotateX(Math.PI / 2), M.tyre, x, 0.32, z);
  }
});

export const cityPrefabs = {
  skyscraper: skyscraper(pick(M.glowBlue)),
  skyscraperGlass: skyscraper(M.glassTeal),
  skyscraperDark: skyscraper(pick(M.glowDark)),
  officeTower: group((g) => {
    boxGrid(g, 4.4, 10, 4.4, 3, 5, 3, M.concrete, 0, 0, 0);
    boxGrid(g, 4.6, 0.4, 4.6, 2, 1, 2, M.concreteDark, 0, 10, 0);
    boxGrid(g, 1.2, 0.9, 1.2, 1, 1, 1, M.metal, -1, 10.4, -0.8);
    boxGrid(g, 1.0, 0.7, 1.4, 1, 1, 1, M.metal, 1.1, 10.4, 0.6);
    door(g, 0.85, 2.22);
  }),
  apartmentRed: group((g) => {
    boxGrid(g, 6, 6.4, 4.6, 4, 4, 3, M.brickRed, 0, 0, 0);
    boxGrid(g, 6.4, 0.3, 5, 2, 1, 1, M.roofTar, 0, 6.4, 0);
    cylStack(g, 0.7, 0.7, 1.3, 1, 8, M.tank, 1.5, 6.7, -0.4);
    door(g, 0.85, 2.32);
  }),
  apartmentYellow: group((g) => {
    boxGrid(g, 5.4, 8, 4.4, 3, 5, 3, M.brickYellow, 0, 0, 0);
    boxGrid(g, 5.8, 0.3, 4.8, 2, 1, 1, M.roofTar, 0, 8, 0);
    boxGrid(g, 1.2, 1, 1.2, 1, 1, 1, M.metal, -1.4, 8.3, 0.3);
    door(g, 0.85, 2.22);
  }),
  shop: group((g) => {
    const wall = pick([M.shopA, M.shopB, M.shopC]);
    boxGrid(g, 5, 3, 4, 3, 2, 2, wall, 0, 0, 0);
    boxGrid(g, 5.2, 0.25, 4.2, 2, 1, 1, M.roofTar, 0, 3, 0);
    boxGrid(g, 5.4, 0.15, 1.6, 2, 1, 1, pick([M.awnA, M.awnB, M.awnC]), 0, 2.3, 2.6);
    flat(g, 2.4, 0.8, 0.15, M.sign, 0, 3.65, 1.9);
    door(g, 0.85, 2.02);
  }),
  kiosk: group((g) => {
    boxGrid(g, 1.8, 2.2, 1.6, 2, 2, 2, M.shopB, 0, 0, 0);
    boxGrid(g, 2.2, 0.2, 2.0, 1, 1, 1, M.awnA, 0, 2.2, 0);
  }),
  gasStation: group((g) => {
    for (const x of [-3, 3]) for (const z of [-1.5, 1.5]) boxGrid(g, 0.32, 3.6, 0.32, 1, 2, 1, M.concreteDark, x, 0, z);
    boxGrid(g, 8, 0.45, 5, 4, 1, 2, M.concrete, 0, 3.6, 0);
    boxGrid(g, 7.4, 0.12, 0.2, 3, 1, 1, M.red, 0, 3.75, 2.55);
    for (const x of [-1.2, 1.2]) boxGrid(g, 0.55, 1.3, 0.45, 1, 2, 1, M.red, x, 0, 0);
    boxGrid(g, 2.6, 2.4, 2.2, 2, 2, 2, M.shopA, 0, 0, -3.8);
    boxGrid(g, 2.9, 0.2, 2.5, 2, 1, 1, M.roofTar, 0, 2.4, -3.8);
  }),
  busStop: group((g) => {
    for (const x of [-1.2, 1.2]) boxGrid(g, 0.12, 2.4, 0.12, 1, 2, 1, M.metalDark, x, 0, -0.4);
    boxGrid(g, 2.8, 0.12, 1.3, 2, 1, 1, M.metal, 0, 2.4, -0.1);
    flat(g, 2.4, 1.6, 0.06, M.glassBlue, 0, 1.2, -0.45);
    for (const x of [-0.6, 0.6]) boxGrid(g, 0.1, 0.45, 0.3, 1, 1, 1, M.metalDark, x, 0, -0.2);
    boxGrid(g, 1.6, 0.1, 0.4, 2, 1, 1, M.bench, 0, 0.45, -0.2);
  }),
  streetLamp: group((g) => {
    cylStack(g, 0.07, 0.11, 5, 2, 6, M.metalDark, 0, 0, 0);
    boxGrid(g, 1.1, 0.1, 0.1, 1, 1, 1, M.metalDark, 0.5, 4.95, 0);
    boxGrid(g, 0.5, 0.2, 0.3, 1, 1, 1, M.lamp, 0.95, 4.78, 0);
  }),
  trafficLight: group((g) => {
    cylStack(g, 0.07, 0.1, 4.2, 2, 6, M.metalDark, 0, 0, 0);
    boxGrid(g, 0.4, 1.1, 0.35, 1, 3, 1, M.metalDark, 0, 3.6, 0.2);
    flat(g, 0.2, 0.2, 0.05, M.red, 0, 4.4, 0.4);
    flat(g, 0.2, 0.2, 0.05, M.green, 0, 3.9, 0.4);
  }),
  hydrant: group((g) => {
    cylStack(g, 0.17, 0.2, 0.65, 1, 8, M.hydrant, 0, 0, 0);
    cylStack(g, 0.2, 0.2, 0.12, 1, 8, M.hydrant, 0, 0.65, 0);
  }),
  dumpster: group((g) => {
    boxGrid(g, 1.9, 1.1, 1.0, 2, 1, 1, M.dump, 0, 0.1, 0);
    boxGrid(g, 2.0, 0.1, 1.1, 2, 1, 1, M.metalDark, 0, 1.2, 0);
  }),
  bench: group((g) => {
    for (const x of [-0.7, 0.7]) boxGrid(g, 0.1, 0.45, 0.4, 1, 1, 1, M.metalDark, x, 0, 0);
    boxGrid(g, 1.8, 0.1, 0.45, 2, 1, 1, M.bench, 0, 0.45, 0);
    boxGrid(g, 1.8, 0.4, 0.08, 2, 1, 1, M.bench, 0, 0.55, -0.22);
  }),
  billboard: group((g) => {
    for (const x of [-2.2, 2.2]) boxGrid(g, 0.25, 6, 0.25, 1, 3, 1, M.steel, x, 0, 0);
    boxGrid(g, 6.4, 3, 0.3, 3, 2, 1, pick(M.board), 0, 6, 0);
  }),
  waterTower: group((g) => {
    for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) boxGrid(g, 0.3, 7, 0.3, 1, 3, 1, M.steel, x, 0, z);
    boxGrid(g, 2.8, 0.3, 0.2, 2, 1, 1, M.steel, 0, 3, 1.2);
    cylStack(g, 1.8, 1.8, 3.2, 2, 12, M.tank, 0, 7, 0);
    cylStack(g, 0.05, 1.9, 1.4, 1, 12, M.metalDark, 0, 10.2, 0);
  }),
  crane: group((g) => {
    boxGrid(g, 2.4, 1, 2.4, 2, 1, 2, M.concreteDark, 0, 0, 0);
    boxGrid(g, 0.7, 14, 0.7, 1, 7, 1, M.crane, 0, 1, 0);
    boxGrid(g, 12, 0.6, 0.6, 6, 1, 1, M.crane, 3, 15, 0);
    boxGrid(g, 1.6, 1.2, 1.2, 1, 1, 1, M.concreteDark, -3.4, 14.2, 0);
    boxGrid(g, 1.2, 1.2, 1.2, 1, 1, 1, M.glassBlue, 0, 15.6, 0);
  }),
  hedge: group((g) => boxGrid(g, 3.2, 1, 0.9, 3, 1, 1, M.hedge, 0, 0, 0)),
  carRed: car(0xd43b3b), carYellow: car(0xf0bd2c), carBlue: car(0x3a73c7), carWhite: car(0xe9e9e4),
};
