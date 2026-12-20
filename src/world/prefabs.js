import * as THREE from 'three';

// Destructible objects built from CHUNKS. A prefab is a Group whose children are all chunk meshes,
// sitting on the ground at the origin, with the "front" (door) towards +z.
// Each chunk carries userData.kind: 'box' (with dims) or 'hull'.
// Big boxes are split into grids and tall shapes into stacks or wedges, so a slice can cut them apart.
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
const M = {
  wall: mat(0xe8d9b5), roof: mat(0xb5473a), wood: mat(0x6b4a2b), leaf: mat(0x2f7d3a, { flatShading: true }),
  pine: mat(0x1f5a35, { flatShading: true }), log: mat(0x8a5a33), rock: mat(0x8a8a86, { flatShading: true }),
  sand: mat(0xe0c690), sandDark: mat(0xc9a96b),
  plank: mat(0xc99a62), wallBlue: mat(0x9fb6c9), roofBrown: mat(0x6e4a35), roofGreen: mat(0x4f7f4f),
  stone: mat(0xa9a69f), barn: mat(0xa8392f), slate: mat(0x4d5560), hay: mat(0xe0b84a),
  awnRed: mat(0xc2453a), awnBlue: mat(0x3f7fbf), wheat: mat(0xd8b23a, { flatShading: true }),
  pumpkin: mat(0xe7872b, { flatShading: true }), soil: mat(0x6b4a2f), white: mat(0xf1ede4),
  crate: mat(0xb07a43), silo: mat(0xb7c0c8),
};

function chunk(group, geo, m, x, y, z, ry = 0, kind = 'hull', dims = null) {
  const mesh = new THREE.Mesh(geo, typeof m === 'function' ? m() : m); // m may be a function that picks a material per chunk
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { kind, dims };
  group.add(mesh);
  return mesh;
}

// w,h,d split into nx*ny*nz boxes. Bottom-centre of the whole block is (cx, y0, cz).
// Cells buried inside the block are skipped, and so are cells where skip(ix,iy,iz) is true (ruined walls).
function boxGrid(group, w, h, d, nx, ny, nz, m, cx, y0, cz, skip = null) {
  const cw = w / nx, ch = h / ny, cd = d / nz;
  for (let ix = 0; ix < nx; ix++) for (let iy = 0; iy < ny; iy++) for (let iz = 0; iz < nz; iz++) {
    if (ix > 0 && ix < nx - 1 && iy > 0 && iy < ny - 1 && iz > 0 && iz < nz - 1) continue;
    if (skip?.(ix, iy, iz)) continue;
    const dims = [cw * 0.99, ch * 0.99, cd * 0.99];
    chunk(group, new THREE.BoxGeometry(...dims), m,
      cx - w / 2 + (ix + 0.5) * cw, y0 + (iy + 0.5) * ch, cz - d / 2 + (iz + 0.5) * cd, 0, 'box', dims);
  }
}

// A (tapered) cylinder or cone split into n stacked slices. rTop/rBot are radii of the whole shape.
function cylStack(group, rTop, rBot, h, n, seg, m, cx, y0, cz) {
  for (let i = 0; i < n; i++) {
    const rb = rBot + (rTop - rBot) * (i / n), rt = rBot + (rTop - rBot) * ((i + 1) / n);
    chunk(group, new THREE.CylinderGeometry(rt, rb, h / n, seg), m, cx, y0 + (i + 0.5) * (h / n), cz);
  }
}

// A pie slice of a cylinder (closed on all sides), centred vertically on the origin.
function wedgeGeo(r, h, a0, a1) {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.lineTo(r * Math.cos(a0), r * Math.sin(a0));
  sh.absarc(0, 0, r, a0, a1, false);
  sh.lineTo(0, 0);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 6 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -h / 2, 0);
  return geo;
}

// A column made of levels, each level split into pie wedges. The seams are staggered from level to level.
// A cut through it leaves lopsided wedges behind that cannot stay balanced, so it really topples.
function wedgeColumn(group, r, h, levels, wedges, m, cx, y0, cz) {
  const lh = h / levels;
  for (let l = 0; l < levels; l++) {
    const phase = l * 0.9;
    for (let w = 0; w < wedges; w++) {
      const a0 = phase + (w / wedges) * Math.PI * 2, a1 = phase + ((w + 1) / wedges) * Math.PI * 2;
      chunk(group, wedgeGeo(r, lh * 0.99, a0, a1), m, cx, y0 + (l + 0.5) * lh, cz);
    }
  }
}

const group = (build) => () => { const g = new THREE.Group(); build(g); return g; };
const door = (g, y, z) => chunk(g, new THREE.BoxGeometry(0.9, 1.7, 0.1), M.wood, 0, y, z, 0, 'box', [0.9, 1.7, 0.1]);
const flat = (g, w, h, d, m, x, y, z) => chunk(g, new THREE.BoxGeometry(w, h, d), m, x, y, z, 0, 'box', [w, h, d]);

const stall = (awning) => group((g) => {
  boxGrid(g, 2.4, 0.9, 1.2, 2, 1, 1, M.plank, 0, 0, 0);
  for (const sx of [-1.1, 1.1]) for (const sz of [-0.5, 0.5]) boxGrid(g, 0.14, 1.6, 0.14, 1, 1, 1, M.wood, sx, 0.9, sz);
  boxGrid(g, 2.8, 0.12, 1.7, 2, 1, 1, awning, 0, 2.5, 0);
  boxGrid(g, 0.5, 0.4, 0.5, 1, 1, 1, M.crate, -0.6, 0.9, 0);
  boxGrid(g, 0.5, 0.4, 0.5, 1, 1, 1, M.crate, 0.5, 0.9, 0.1);
});

// Each factory returns a Group whose origin sits on the ground.
export const prefabs = {
  // ---------- generic ----------
  house: group((g) => {
    boxGrid(g, 4, 3, 4, 3, 3, 3, M.wall, 0, 0, 0);
    chunk(g, new THREE.ConeGeometry(3.4, 1.8, 4), M.roof, 0, 3.9, 0, Math.PI / 4);
    door(g, 0.85, 2.02);
  }),
  tree: group((g) => {
    cylStack(g, 0.2, 0.3, 2, 2, 6, M.wood, 0, 0, 0);
    cylStack(g, 0.02, 1.3, 3.2, 2, 7, M.leaf, 0, 1.8, 0);
  }),
  pine: group((g) => {
    cylStack(g, 0.2, 0.3, 2, 2, 6, M.wood, 0, 0, 0);
    cylStack(g, 0.02, 1.5, 2.4, 1, 7, M.pine, 0, 1.6, 0);
    cylStack(g, 0.02, 1.2, 2.2, 1, 7, M.pine, 0, 3.1, 0);
    cylStack(g, 0.02, 0.8, 2, 1, 7, M.pine, 0, 4.5, 0);
  }),
  cabin: group((g) => {
    boxGrid(g, 5, 2.6, 3.6, 4, 2, 3, M.log, 0, 0, 0);
    chunk(g, new THREE.ConeGeometry(3.6, 1.6, 4), M.roof, 0, 3.4, 0, Math.PI / 4);
    door(g, 0.8, 1.82);
    cylStack(g, 0.3, 0.3, 1.4, 1, 6, M.rock, 1.6, 2.9, -0.6);
  }),
  rock: group((g) => chunk(g, new THREE.DodecahedronGeometry(1, 0), M.rock, 0, 0.7, 0)),

  // ---------- village ----------
  townhall: group((g) => {
    boxGrid(g, 10, 4.5, 8, 5, 3, 4, M.wall, 0, 0, 0);
    chunk(g, new THREE.ConeGeometry(7.2, 2.4, 4), M.roofBrown, 0, 5.7, 0, Math.PI / 4);
    boxGrid(g, 2.8, 4.5, 2.8, 2, 3, 2, M.wall, 0, 4.5, 0); // clock tower
    chunk(g, new THREE.ConeGeometry(2.4, 2.4, 4), M.roofBrown, 0, 10.2, 0, Math.PI / 4);
    flat(g, 1.3, 1.3, 0.12, M.white, 0, 7.4, 1.46); // clock face
    boxGrid(g, 4, 0.5, 1.6, 1, 1, 1, M.stone, 0, 0, 4.8); // front steps
    flat(g, 1.4, 2.4, 0.12, M.wood, 0, 1.2, 4.02);
  }),
  well: group((g) => {
    cylStack(g, 1.0, 1.0, 0.9, 1, 10, M.stone, 0, 0, 0);
    boxGrid(g, 0.16, 1.7, 0.16, 1, 1, 1, M.wood, -0.8, 0.9, 0);
    boxGrid(g, 0.16, 1.7, 0.16, 1, 1, 1, M.wood, 0.8, 0.9, 0);
    chunk(g, new THREE.ConeGeometry(1.3, 0.8, 4), M.roofBrown, 0, 3.0, 0, Math.PI / 4);
  }),
  stallRed: stall(M.awnRed),
  stallBlue: stall(M.awnBlue),
  longhouse: group((g) => {
    boxGrid(g, 7, 2.8, 3.6, 5, 2, 3, M.plank, 0, 0, 0);
    chunk(g, new THREE.ConeGeometry(3.0, 1.8, 4), M.roofGreen, -1.75, 3.7, 0, Math.PI / 4);
    chunk(g, new THREE.ConeGeometry(3.0, 1.8, 4), M.roofGreen, 1.75, 3.7, 0, Math.PI / 4);
    door(g, 0.85, 1.82);
  }),
  tallhouse: group((g) => {
    boxGrid(g, 3.6, 6, 3.6, 3, 5, 3, M.wallBlue, 0, 0, 0);
    chunk(g, new THREE.ConeGeometry(3.1, 2.2, 4), M.roofBrown, 0, 7.1, 0, Math.PI / 4);
    door(g, 0.85, 1.82);
  }),
  barn: group((g) => {
    boxGrid(g, 7, 4, 5, 5, 3, 4, M.barn, 0, 0, 0);
    chunk(g, new THREE.ConeGeometry(5.6, 2.8, 4), M.slate, 0, 5.4, 0, Math.PI / 4);
    flat(g, 2.4, 3, 0.12, M.white, 0, 1.5, 2.56);
  }),
  silo: group((g) => {
    cylStack(g, 1.4, 1.4, 7, 5, 10, M.silo, 0, 0, 0);
    cylStack(g, 0.05, 1.4, 1.3, 1, 10, M.slate, 0, 7, 0);
  }),
  windmill: group((g) => {
    cylStack(g, 1.2, 2, 6, 4, 8, M.white, 0, 0, 0);
    cylStack(g, 0.05, 1.5, 1.6, 1, 8, M.roofBrown, 0, 6, 0);
    boxGrid(g, 0.35, 7, 0.12, 1, 1, 1, M.wood, 0, 1.7, 1.42); // blades: a cross on the front
    boxGrid(g, 7, 0.35, 0.12, 1, 1, 1, M.wood, 0, 5.025, 1.42);
  }),
  hayBale: group((g) => boxGrid(g, 1.3, 0.9, 0.9, 1, 1, 1, M.hay, 0, 0, 0)),
  fence: group((g) => {
    for (const x of [-2, 0, 2]) boxGrid(g, 0.16, 1.1, 0.16, 1, 1, 1, M.wood, x, 0, 0);
    for (const y of [0.3, 0.75]) for (const x of [-1, 1]) boxGrid(g, 2, 0.12, 0.1, 1, 1, 1, M.plank, x, y, 0);
  }),
  wheatField: group((g) => {
    boxGrid(g, 8, 0.15, 8, 4, 1, 4, M.soil, 0, 0, 0);
    for (const x of [-3, -1, 1, 3]) for (const z of [-3, -1, 1, 3]) cylStack(g, 0.03, 0.4, 1.1, 1, 6, M.wheat, x, 0.1, z);
  }),
  pumpkinField: group((g) => {
    boxGrid(g, 8, 0.15, 8, 4, 1, 4, M.soil, 0, 0, 0);
    for (const x of [-2.6, 0, 2.6]) for (const z of [-2.6, 0, 2.6]) chunk(g, new THREE.DodecahedronGeometry(0.4, 0), M.pumpkin, x, 0.48, z);
  }),

  // ---------- ruins ----------
  // wedge column: three levels of three pie slices, seams staggered
  pillar: group((g) => {
    boxGrid(g, 1.8, 0.5, 1.8, 1, 1, 1, M.sandDark, 0, 0, 0);
    wedgeColumn(g, 0.62, 4.5, 3, 3, M.sand, 0, 0.5, 0);
    boxGrid(g, 1.6, 0.5, 1.6, 1, 1, 1, M.sandDark, 0, 5, 0);
  }),
  arch: group((g) => {
    boxGrid(g, 1.1, 5, 1.1, 1, 4, 1, M.sand, -2, 0, 0);
    boxGrid(g, 1.1, 5, 1.1, 1, 4, 1, M.sand, 2, 0, 0);
    boxGrid(g, 5.2, 1.1, 1.3, 3, 1, 1, M.sandDark, 0, 4.95, 0);
  }),
  tower: group((g) => {
    wedgeColumn(g, 2.2, 9, 5, 2, M.sand, 0, 0, 0); // halves with staggered seams: tips over instead of stacking
    cylStack(g, 2.6, 2.6, 0.8, 1, 10, M.sandDark, 0, 9, 0);
    cylStack(g, 0.02, 2.4, 2.4, 1, 10, M.roof, 0, 9.8, 0);
  }),
  obelisk: group((g) => {
    cylStack(g, 0.55, 1.0, 7, 5, 4, M.sandDark, 0, 0, 0);
    cylStack(g, 0.02, 0.55, 1.1, 1, 4, M.sand, 0, 7, 0);
  }),
  brokenWall: group((g) => {
    // jagged top: some upper blocks have fallen away already
    boxGrid(g, 6, 3, 0.8, 6, 3, 1, M.sandDark, 0, 0, 0, (ix, iy) => (iy === 2 && (ix === 1 || ix === 4)) || (iy === 1 && ix === 5));
    boxGrid(g, 0.8, 3, 2.4, 1, 3, 2, M.sandDark, -3.4, 0, 1.6);
  }),
  steppedPyramid: group((g) => {
    boxGrid(g, 8, 1.5, 8, 3, 1, 3, M.sand, 0, 0, 0);
    boxGrid(g, 5.4, 1.5, 5.4, 3, 1, 3, M.sandDark, 0, 1.5, 0);
    boxGrid(g, 3, 1.5, 3, 2, 1, 2, M.sand, 0, 3, 0);
    chunk(g, new THREE.ConeGeometry(0.9, 1.2, 4), M.sandDark, 0, 5.1, 0, Math.PI / 4);
  }),
  statue: group((g) => {
    boxGrid(g, 1.6, 1.2, 1.6, 2, 1, 2, M.sandDark, 0, 0, 0);
    boxGrid(g, 0.9, 2.4, 0.7, 1, 3, 1, M.sand, 0, 1.2, 0);
    boxGrid(g, 0.3, 1.4, 0.3, 1, 1, 1, M.sand, -0.65, 2.0, 0);
    boxGrid(g, 0.3, 1.4, 0.3, 1, 1, 1, M.sand, 0.65, 2.0, 0);
    chunk(g, new THREE.DodecahedronGeometry(0.42, 0), M.sand, 0, 4.0, 0);
  }),
};

export { mat, chunk, boxGrid, cylStack, wedgeGeo, wedgeColumn, group, door, flat };
