// Specs are placed in order, so the important buildings come first.
// You stand in the middle of the village square. The town hall is straight ahead.
export default {
  id: 'village',
  name: 'Village Square',
  blurb: 'Town hall, market stalls, houses, barns and fields all around you.',
  seed: 2024,
  sky: { top: 0x4f9be0, color: 0x9ad0f5, fogNear: 70, fogFar: 200 },
  light: { sun: 0xfff2d6, sunIntensity: 2.2, sunPos: [40, 60, 20], sky: 0xdff1ff, ground: 0x5a7a45, hemi: 0.85 },
  terrain: { color: 0x6fae4f, hillHeight: 0, hillRadius: 10, roughness: 0.35, flatRadius: 22 },
  plaza: { radius: 12.5, color: 0xb9b2a3, inner: 0xcfc6b2 },
  // clearance = roughly the object's radius: two objects keep (clearanceA + clearanceB) metres between their centres
  objects: [
    // the heart of the village
    { type: 'townhall', at: [[0, -19]], clearance: 7, scale: [1, 1], points: 450 },
    { type: 'well', at: [[5.5, -5]], clearance: 1.4, scale: [1, 1], points: 80 },
    { type: 'stallRed', count: 3, ring: { r: 9, start: 30, end: 150, jitterDeg: 5, jitterR: 0.8 }, clearance: 1.9, scale: [1, 1], points: 60 },
    { type: 'stallBlue', count: 3, ring: { r: 9, start: 190, end: 330, jitterDeg: 5, jitterR: 0.8 }, clearance: 1.9, scale: [1, 1], points: 60 },
    // inner ring of houses around the square, all facing it
    { type: 'tallhouse', count: 4, ring: { r: 23, start: 10, end: 370, jitterDeg: 8, jitterR: 1.5 }, clearance: 3.3, scale: [0.95, 1.1], points: 170 },
    { type: 'longhouse', count: 4, ring: { r: 23, start: 55, end: 415, jitterDeg: 8, jitterR: 1.5 }, clearance: 4.4, scale: [0.95, 1.05], points: 150 },
    { type: 'house', count: 7, ring: { r: 24, start: 0, end: 360, jitterDeg: 10, jitterR: 2 }, clearance: 3.3, scale: [0.9, 1.1], points: 100 },
    // outer ring of houses
    { type: 'house', count: 7, ring: { r: 33, start: 15, end: 375, jitterDeg: 10, jitterR: 2 }, clearance: 3.3, scale: [0.9, 1.15], points: 100 },
    { type: 'tallhouse', count: 2, ring: { r: 33, start: 60, end: 300, jitterDeg: 10, jitterR: 2 }, clearance: 3.3, scale: [0.95, 1.1], points: 170 },
    // farms further out
    { type: 'barn', count: 3, ring: { r: 46, start: 20, end: 380, jitterDeg: 15, jitterR: 3 }, clearance: 5.6, scale: [1, 1.15], points: 220 },
    { type: 'silo', count: 3, ring: { r: 49, start: 45, end: 405, jitterDeg: 12, jitterR: 3 }, clearance: 1.9, scale: [1, 1.1], points: 140 },
    { type: 'windmill', count: 2, ring: { r: 56, start: 100, end: 460, jitterDeg: 20, jitterR: 3 }, clearance: 3.8, scale: [1, 1.1], points: 250 },
    { type: 'wheatField', count: 5, minR: 40, maxR: 66, clearance: 5.8, scale: [1, 1.1], points: 160 },
    { type: 'pumpkinField', count: 4, minR: 40, maxR: 66, clearance: 5.8, scale: [1, 1.1], points: 120 },
    { type: 'hayBale', count: 14, minR: 38, maxR: 68, clearance: 1.1, scale: [0.9, 1.2], points: 15 },
    { type: 'fence', count: 22, minR: 38, maxR: 70, clearance: 2.3, scale: [1, 1], points: 20 },
    { type: 'tree', count: 14, minR: 29, maxR: 62, clearance: 2.2, scale: [0.9, 1.5], points: 20 },
    { type: 'tree', count: 60, minR: 66, maxR: 92, clearance: 2.2, scale: [1, 1.8], points: 20 },
  ],
};
