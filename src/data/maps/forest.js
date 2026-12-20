export default {
  id: 'forest',
  name: 'Pine Forest',
  blurb: 'Dense pines and log cabins. Long slices mow down whole rows.',
  seed: 4242,
  sky: { top: 0x7f9c8c, color: 0xb9c9b0, fogNear: 25, fogFar: 100 },
  light: { sun: 0xffe8c0, sunIntensity: 1.8, sunPos: [-30, 50, 40], sky: 0xcfe0c8, ground: 0x2f4a2a, hemi: 0.7 },
  terrain: { color: 0x3f7a3a, hillHeight: 4, hillRadius: 12, roughness: 1.6 },
  objects: [
    { type: 'pine', count: 150, minR: 7, maxR: 75, clearance: 2.2, scale: [0.9, 2.0], points: 15 },
    { type: 'cabin', count: 5, minR: 15, maxR: 40, clearance: 6, scale: [1, 1.2], points: 120 },
    { type: 'rock', count: 14, minR: 8, maxR: 60, clearance: 2.5, scale: [0.8, 2.2], points: 30 },
  ],
};
