export default {
  id: 'ruins',
  name: 'Desert Ruins',
  blurb: 'Columns, obelisks, broken walls, statues and a stepped pyramid.',
  seed: 777,
  sky: { top: 0x6aa6dc, color: 0xf2c58b, fogNear: 50, fogFar: 170 },
  light: { sun: 0xffd9a0, sunIntensity: 2.6, sunPos: [60, 40, -30], sky: 0xffe6c4, ground: 0xb08a5a, hemi: 0.7 },
  terrain: { color: 0xd8b878, hillHeight: 3.5, hillRadius: 16, roughness: 0.7 },
  objects: [
    { type: 'steppedPyramid', count: 2, minR: 30, maxR: 55, clearance: 9, scale: [1, 1.3], points: 260 },
    { type: 'tower', count: 4, minR: 22, maxR: 60, clearance: 6, scale: [1, 1.4], points: 150 },
    { type: 'arch', count: 7, minR: 14, maxR: 55, clearance: 6, scale: [1, 1.5], points: 90 },
    { type: 'brokenWall', count: 8, minR: 12, maxR: 62, clearance: 5, scale: [1, 1.3], points: 120 },
    { type: 'pillar', count: 18, minR: 10, maxR: 62, clearance: 3, scale: [0.9, 1.5], points: 60 },
    { type: 'obelisk', count: 6, minR: 12, maxR: 65, clearance: 2.8, scale: [0.9, 1.5], points: 130 },
    { type: 'statue', count: 7, minR: 10, maxR: 62, clearance: 2.4, scale: [0.9, 1.4], points: 100 },
    { type: 'rock', count: 14, minR: 8, maxR: 70, clearance: 2.5, scale: [0.8, 2.5], points: 30 },
  ],
};
