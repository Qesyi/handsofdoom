// All tunable numbers live here (see CLAUDE.md). Map-specific numbers live in data/maps/.
export const config = {
  camera: {
    fov: 70,
    eyeHeight: 1.7,
    lookSensitivity: 0.004, // radians per pixel of drag
    handTurnGain: 4.0, // radians of turn per full camera-frame width the fist moves
    handDeadzone: 0.0015, // ignore tiny fist movements (normalized units) to avoid drift
    pitchMin: -0.6,
    pitchMax: 0.6,
  },
  groundSize: 200,
  tracking: {
    // Local copy is used if present, otherwise the model is fetched from Google's CDN.
    modelLocal: `${import.meta.env?.BASE_URL ?? '/'}models/hand_landmarker.task`,
    modelRemote: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
    wasmPath: `${import.meta.env?.BASE_URL ?? '/'}mediapipe`,
    numHands: 2,
    smoothing: 0.5, // 0 = frozen, 1 = raw (exponential smoothing of landmarks)
    video: { width: 640, height: 480 },
  },
  slice: {
    minPointDist: 0.006, // screen fraction: skip points closer than this so the stroke stays light
    minPoints: 4, // shorter strokes are treated as accidental pinches and dropped
    handRange: [0.12, 0.88], // webcam area that maps to the full screen (so you can reach the edges)
    lineHalfWidth: 0.012, // blade thickness for hit tests, as a fraction of screen height
    maxRange: 110, // metres: chunks farther than this are not cut
    chunkReach: 0.8, // how much of a chunk's size counts as touched by the line (0..1)
    fadeMs: 350, // how long a finished line glows before fading
    color: [120, 220, 255], // rgb of the blade glow
  },
  scoring: {
    comboWindow: 2.2, // seconds: a slice within this time of the last one extends the combo
    multStep: 0.5, // multiplier added per extra chained slice
    maxMult: 5,
    multiStructureBonus: 0.2, // +20% per extra object cut by one single slice
    bigCut: { pieces: 30, bonus: 0.5 }, // a slice that breaks this many pieces at once pays +50%
  },
  modes: {
    sandbox: { label: 'Sandbox', blurb: 'No timer. Relax.' },
    timed: { label: 'Timed', blurb: 'Score as much as you can.', seconds: 60 },
  },
  respawn: {
    delay: 20, // seconds after an object is wrecked until a fresh one grows back
    burntDelay: 12, // seconds after a burnt object's last fire goes out until a fresh one grows back
    wreckedFraction: 0.35, // wrecked = this fraction or less of its chunks still standing
    growSeconds: 0.7,
  },
  fx: {
    volume: 0.5, // master volume 0..1 (M key mutes)
    impactDrop: 3.5, // m/s of sudden speed loss that counts as a hard impact (dust + thud)
    dustMax: 700, // particle pool size
    fovKick: 3.5, // degrees the view punches out on the biggest cuts
    shake: {
      cut: 0.15, // trauma added by any cut
      perChunk: 0.008, // extra trauma per piece broken
      maxCut: 0.6,
      impact: 0.05, // extra trauma from a hard landing (scaled by how hard)
      decay: 1.7, // trauma lost per second
      maxAngle: 0.04, // radians of camera wobble at full trauma
    },
  },
  physics: {
    gravity: -14, // a bit heavier than real life: feels punchier
    maxFree: 400, // cap on loose chunks; the oldest vanish first
    lifetime: 25, // seconds a loose chunk lasts
    fade: 0.8, // seconds it shrinks away at the end
    cutSpeed: 4, // m/s pushing the two sides of a cut apart
    forwardSpeed: 2.5, // m/s pushing cut chunks away from you
    liftSpeed: 1.2, // m/s small upward pop so cuts feel snappy
    spin: 3, // rad/s of random tumble on cut chunks
    friction: 0.55, // loose chunks: lower = slide off each other more easily
    // Parts whose link to the ground is cut do not just drop: they tip over, pivoting around the cut.
    tip: {
      spin: 0.8, // rad/s of tipping rotation around the cut (gravity does the rest)
      slide: 0.5, // m/s of extra slide in the swipe direction
      forwardBias: 0.5, // how much "away from you" is mixed into the tipping direction (0..1)
      maxSpeed: 5, // m/s cap so tall things do not launch
    },
  },
  fire: {
    reach: 35, // metres the flame stream travels
    speed: 30, // m/s of flame particles
    rate: 260, // flame particles per second leaving your hand
    spread: 1.4, // m/s of sideways wobble
    coneTan: 0.035, // widening of the hit cone with distance
    splashRadius: 2.0, // metres around the impact point that catch fire
    burnTime: [4.5, 7.5], // seconds a piece burns (random in range)
    smolder: 2.2, // seconds of smoke after the flames die
    spreadChance: 0.22, // chance per tick that a burning piece lights each touching piece of the same object
    spreadEvery: 0.6, // seconds between spread ticks
    pointsMultiplier: 1.3, // points a piece pays in total over its burn, relative to its slice value
    charColor: 0x15100d,
    maxFlames: 1600, // particle pools
    maxSmoke: 800,
  },
  gestures: {
    // Ratios are relative to hand size (wrist to middle-finger knuckle), so they work at any distance.
    pinchOn: 0.28, // thumb-index gap below this starts a pinch
    pinchOff: 0.42, // gap above this ends it (hysteresis)
    fistOn: 1.05, // mean fingertip-to-wrist ratio below this = fist
    fistOff: 1.3,
    // Flame sign: index + middle finger up and together, ring + pinky folded (ratios to hand size)
    flame: { extOn: 1.5, extOff: 1.3, foldOn: 1.3, foldOff: 1.5, togetherOn: 0.45, togetherOff: 0.6 },
    // Spell signs. Ratios to hand size. A finger is "up" above ext*, "folded" below fold*; the thumb is "out" when its tip is far from the index knuckle.
    signs: { extOn: 1.5, extOff: 1.3, foldOn: 1.3, foldOff: 1.5, thumbOn: 0.95, thumbOff: 0.8 },
    minHoldFrames: 2, // frames a new state must hold before it counts
  },
  // Skills: slice is always available; exactly one spell is "active" at a time. A sign combo switches it.
  // Every spell is cast with the same sign (castSign, held), aimed with the raised fingertips.
  skills: {
    start: 'fire',
    castSign: 'flame', // two fingers up and together
    stepTime: 2.5, // seconds allowed to reach the next sign of a combo
    dwell: 0.2, // seconds a sign must be held to count as a step (ignores signs passed through)
    combos: {
      fire: ['rock', 'open', 'flame'], // rock-on, open the hand, ignite
      lightning: ['rock', 'flame', 'bolt'], // two fingers become three
      telekinesis: ['rock', 'open', 'fist'], // open the hand, then grab
      earthquake: ['rock', 'fist', 'open'], // clench, then slam the palm down
    },
    info: {
      fire: { name: 'Fire', icon: '\u{1F525}' },
      lightning: { name: 'Lightning', icon: '\u26A1' },
      telekinesis: { name: 'Telekinesis', icon: '\u{1F300}' },
      earthquake: { name: 'Earthquake', icon: '\u{1F30B}' },
    },
  },
  // Lightning (active skill): hold the cast sign to keep striking where you point.
  lightning: {
    interval: 0.5, // seconds between strikes while the sign is held
    reach: 140, // metres
    coneTan: 0.04, // aim forgiveness that widens with distance
    strikeRadius: 2.4, // pieces this close to the impact always break loose
    splashRadius: 4.2, // pieces up to here break with splashChance
    splashChance: 0.5,
    arcs: 3, // how many other nearby objects the bolt jumps to
    arcRange: 11, // metres: how far it can jump
    arcRadius: 2.0, // pieces this close to where an arc lands break loose
    igniteChance: 0.45, // chance per piece near the impact to catch fire
    igniteRadius: 3.0,
    blast: { speed: 6.5, up: 4.5 }, // m/s pieces fly outward / up
    skyHeight: 80, // bolts start this high above the impact
    boltLife: 0.28, // seconds a bolt stays visible
    flash: 0.5, // peak brightness of the full-screen flash (0..1)
    shake: 0.35,
    minHeight: 0.02,
  },
  // Earthquake (active skill, cast with the shared sign; the shockwave starts on cast). A shockwave runs out from you and wrecks a large share of everything.
  earthquake: {
    cooldown: 8, // seconds before it can be cast again
    speed: 42, // m/s the shockwave travels
    radius: 115, // metres it travels before fading
    hitChance: 0.55, // chance that each object in its path is hit at all
    breakFraction: 0.55, // average share of a hit object's pieces that break loose (lower pieces more likely)
    tick: 0.1, // seconds between damage passes (batches the score popups and sounds)
    maxFree: 700, // loose-piece cap while the quake is on
    capHold: 16, // seconds the raised cap is kept
    jump: { up: [4, 8], out: 2.2 }, // m/s upward / outward kick for pieces that break loose
    shake: 0.55, // trauma added every tick while it is on
    duration: 3.2, // seconds of rumble and shaking
  },
  // Telekinesis (active skill): hold the cast sign. Loose rubble rises and orbits where you point; drop the sign to throw it.
  telekinesis: {
    distance: 13, // metres in front of you where rubble gathers
    minHeight: 2.5, // never lower than this above the ground
    grabRate: 45, // pieces picked up per second
    maxHeld: 70,
    range: 75, // only rubble within this distance of you can be grabbed
    stiffness: 7, // how hard pieces are pulled toward their spot
    maxSpeed: 26,
    orbit: [1.3, 3.8], // radius range of the cloud
    throwSpeed: 36, // m/s
    spread: 0.05, // aim scatter of thrown pieces (radians)
    hitWindow: 2.4, // seconds a thrown piece can still smash intact things
    hitRadius: 0.55, // extra reach (metres) when a flying piece touches intact pieces
    maxHits: 24, // intact pieces broken per frame, at most
    hitSpeedFrac: 0.35, // how much of the thrower's speed the broken pieces get
  },
};
