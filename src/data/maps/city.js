// Specs are placed in order, so the big landmarks come first and the small street furniture fills the gaps.
// You stand on a paved plaza; glass towers, offices, apartments and shops surround you in the sunset.
export default {
  id: 'city',
  name: 'Sunset City',
  blurb: 'Glass towers, apartments, shops, cranes, billboards and traffic under an orange sky.',
  seed: 3131,
  sky: { top: 0x3a3478, color: 0xff9a62, fogNear: 60, fogFar: 220 },
  light: { sun: 0xff9a52, sunIntensity: 2.7, sunPos: [-60, 26, -50], sky: 0xffb894, ground: 0x6b4c5c, hemi: 0.85 },
  // Cinematic quality level: real PBR textures + a sunset sky for lighting and reflections (files in public/pbr and public/hdr)
  cinematic: { hdr: 'venice_sunset_1k.hdr', envIntensity: 0.5, pbr: true },
  terrain: { color: 0x5b5c62, hillHeight: 0, hillRadius: 10, roughness: 0, texture: 'asphalt', textureRepeat: 50 },
  plaza: { radius: 13, color: 0xcfc6b8, inner: 0xe3dccd, texture: 'paving' },
  objects: [
    // towers on the horizon
    { type: 'skyscraper', count: 5, ring: { r: 58, start: 5, end: 365, jitterDeg: 6, jitterR: 2 }, clearance: 6.2, scale: [1, 1.25], points: 380 },
    { type: 'skyscraperGlass', count: 4, ring: { r: 62, start: 35, end: 395, jitterDeg: 8, jitterR: 3 }, clearance: 6.2, scale: [1, 1.2], points: 360 },
    { type: 'skyscraperDark', count: 6, ring: { r: 76, start: 10, end: 370, jitterDeg: 6, jitterR: 3 }, clearance: 6.2, scale: [1, 1.3], points: 380 },
    { type: 'skyscraper', count: 3, ring: { r: 80, start: 25, end: 385, jitterDeg: 8, jitterR: 3 }, clearance: 6.2, scale: [1, 1.2], points: 380 },
    // mid-rise blocks
    { type: 'officeTower', count: 9, ring: { r: 46, start: 0, end: 360, jitterDeg: 6, jitterR: 2 }, clearance: 4.8, scale: [0.95, 1.2], points: 220 },
    { type: 'apartmentRed', count: 8, ring: { r: 36, start: 8, end: 368, jitterDeg: 6, jitterR: 1.5 }, clearance: 4.2, scale: [0.95, 1.1], points: 190 },
    { type: 'apartmentYellow', count: 5, ring: { r: 38, start: 28, end: 388, jitterDeg: 8, jitterR: 1.5 }, clearance: 4.0, scale: [0.95, 1.1], points: 180 },
    // shops around the plaza
    { type: 'shop', count: 12, ring: { r: 25, start: 0, end: 360, jitterDeg: 5, jitterR: 1 }, clearance: 3.6, scale: [0.95, 1.1], points: 110 },
    // landmarks scattered about
    { type: 'gasStation', count: 2, minR: 30, maxR: 62, clearance: 6, scale: [1, 1], points: 200 },
    { type: 'crane', count: 3, minR: 32, maxR: 68, clearance: 4.8, scale: [1, 1.2], points: 260 },
    { type: 'waterTower', count: 3, minR: 32, maxR: 68, clearance: 3, scale: [1, 1.2], points: 230 },
    { type: 'billboard', count: 5, minR: 24, maxR: 70, clearance: 4.5, scale: [1, 1.2], points: 140 },
    // street life
    { type: 'busStop', count: 6, ring: { r: 17, start: 10, end: 370, jitterDeg: 12, jitterR: 0.6 }, clearance: 2, scale: [1, 1], points: 70 },
    { type: 'kiosk', count: 4, ring: { r: 19.5, start: 40, end: 400, jitterDeg: 15, jitterR: 0.6 }, clearance: 1.8, scale: [1, 1], points: 60 },
    { type: 'streetLamp', count: 10, ring: { r: 15, start: 0, end: 360, jitterDeg: 6, jitterR: 0.4 }, clearance: 0.7, scale: [1, 1.1], points: 40 },
    { type: 'trafficLight', count: 4, ring: { r: 21, start: 20, end: 380, jitterDeg: 10, jitterR: 0.5 }, clearance: 0.8, scale: [1, 1], points: 40 },
    { type: 'bench', count: 6, ring: { r: 10, start: 0, end: 360, jitterDeg: 10, jitterR: 0.4 }, clearance: 1.2, scale: [1, 1], points: 30 },
    { type: 'hedge', count: 8, ring: { r: 22, start: 15, end: 375, jitterDeg: 12, jitterR: 0.5 }, clearance: 1.8, scale: [1, 1], points: 25 },
    { type: 'tree', count: 14, minR: 14, maxR: 60, clearance: 1.8, scale: [0.9, 1.3], points: 40 },
    { type: 'carRed', count: 5, minR: 15, maxR: 58, clearance: 2.0, scale: [1, 1], points: 70 },
    { type: 'carYellow', count: 5, minR: 15, maxR: 58, clearance: 2.0, scale: [1, 1], points: 70 },
    { type: 'carBlue', count: 5, minR: 15, maxR: 58, clearance: 2.0, scale: [1, 1], points: 70 },
    { type: 'carWhite', count: 4, minR: 15, maxR: 58, clearance: 2.0, scale: [1, 1], points: 70 },
    { type: 'dumpster', count: 6, minR: 22, maxR: 60, clearance: 1.5, scale: [1, 1], points: 40 },
    { type: 'hydrant', count: 8, minR: 14, maxR: 50, clearance: 0.6, scale: [1, 1], points: 20 },
  ],
};
