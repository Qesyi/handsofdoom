# CLAUDE.md

Guidance for Claude when working in this repository.

## Project

A first-person, stress-relief destruction game played with webcam hand tracking.

You are a character standing on a hilltop with magical power. You cannot move, only turn. Using hand gestures, you slice houses, trees and hills into pieces with real physics, for points.

- **Working title:** TBD
- **Core loop:** look around -> pinch and draw a slice line -> release -> everything behind the line is cut and collapses -> score
- **Scope rule:** Perfect ONE spell (slicing) before adding any other. Extra spells, modes and content go in `docs/backlog.md`.

## Controls (hand tracking)

| Gesture | Action |
|---|---|
| **Fist (grab) + drag** | Turn the camera. Dragging the hand left/right/up/down rotates the view, like dragging the world. Fist closed = grab, open = release. |
| **Pinch (thumb + index) held** | Start a slice. A glowing line follows the fingertips. |
| **Pinch released** | Fire the slice: everything behind the drawn line is cut. |
| **Two fingers up and together** (index + middle, ring/pinky/thumb folded) | **Fire spell.** A continuous flame-hose pours towards the fingertips for as long as the sign is held. |
| **Same two-finger sign** | **Casts the active skill** (fire, lightning, telekinesis or earthquake, whichever is active, shown bottom right). Slice is always available besides it. |
| **Sign combos** (each starts with rock-on = index + pinky up; every sign held 0.2 s, each step within 2.5 s) | **Switch the active skill.** Fire: rock-on, open palm, two fingers. Lightning: rock-on, two fingers, three fingers. Telekinesis: rock-on, open palm, fist. Earthquake: rock-on, fist, open palm. The game starts with Fire. |

Mouse/keyboard fallback: left-drag turns, right-drag slices, keys **1-4** pick the active skill (fire, lightning, telekinesis, earthquake), hold **F** and aim with the mouse to cast it. M mutes, R restarts, Esc is the map menu, H toggles the hand overlay.

Rules:
- Fist, flame, bolt, call, rock, pinch and open are mutually exclusive. The finger-pattern signs (bolt, call, rock) are checked before the fist. Thresholds: `config.gestures.signs`.
- Old line: Fist, flame, pinch and open are mutually exclusive (priority in that order). Use clear thresholds plus a small hysteresis and a few frames of smoothing so gestures do not flicker.
- The flame sign needs index + middle FAR from the wrist, ring + pinky FOLDED, and the two raised fingertips close together (a spread "peace" sign must not trigger it). Thresholds are in `config.gestures.flame`; the debug overlay shows the live finger numbers for tuning.
- Smooth the fingertip position so the line is not jittery.
- One hand can spray while the other hand turns (fist) or slices (pinch).

## Fire spell (`src/spells/fire.js`)

- While an aim point exists, flame particles stream from just below the camera toward it (reach 35 m). The stream ends at the first thing it hits (ground or the nearest chunk in a narrow cone), so objects in front shield the ones behind.
- Chunks within ~2 m of the impact catch fire. Fire spreads between touching chunks of the same object, chars them black, glows, smokes, then goes out. Charred chunks can never be lit again; respawned objects are fresh.
- Burnt objects stay intact and can still be sliced; loose burning pieces keep burning as they fall.
- A burnt object (any charred piece, nothing burning any more) resets itself after `config.respawn.burntDelay` seconds: the old one vanishes and a fresh copy grows back in the same spot.
- Points: a steady trickle while pieces burn (about 1.3x the piece's slice value in total over its burn), no combo. Stops when the fire is out.
- All numbers are in `config.fire`.

## More spells (`src/spells/`)

- **Active skill system**: `config.skills` (combos, cast sign, dwell). `combo.js` matches the sequences (several can share a prefix). While a combo is under way `combo.locked` pauses turning, slicing and casting. `main.js` has `active` and `setSkill`. The earthquake is a one-shot per cast with an 8 s cooldown bar in the skill box.
- **Lightning (`lightning.js`)**: with it active, hold the cast sign. Each strike drops a jagged bolt (camera-facing ribbons, white core + blue glow) from the sky onto the aim point, breaks nearby pieces loose (`Destruction.shatter`), may ignite pieces (`Fire.ignitePoint`), and arcs to up to 3 other nearby objects. Pointing at the sky does nothing. Numbers: `config.lightning`.
- **Earthquake (`earthquake.js`)**: on cast a shockwave runs outward at 42 m/s; each object in its path is hit with probability `hitChance`, a share of its pieces (lower ones more likely) breaks loose and the rest topples if unsupported. Damage is applied every 0.1 s in batches. The loose-piece cap is raised while it runs. Numbers: `config.earthquake`.
- **Telekinesis (`telekinesis.js`)**: loose pieces (not the intact ones) near you are grabbed (gravity off, velocity steered to an orbit around the point 13 m in front of the aim). Held pieces carry `held = true` in the physics list so they are not removed by the cap and do not trigger impact dust. Dropping the sign throws them at the aim; thrown pieces break intact pieces they touch.
- `aim.js` has the shared screen-point to world ray helper.
- All spells are tested headless with real physics (see `/tmp` style scripts: build the map with `loadMap`, call the spell's `update` and check counts). Hand-sign thresholds and visuals have only been checked on synthetic data.

## Slice mechanic

1. While pinched, record the fingertip path as a 2D stroke in screen space.
2. On release, simplify the stroke into a few straight segments.
3. Cast the stroke into the 3D scene as a cutting plane (one per segment) from the camera.
4. Any object chunk intersected by the plane is cut free and becomes a dynamic physics body, with an impulse pushing it away from the cut.

### Destruction approach (Stage 1: pre-fractured)

- Houses, trees and hill sections are authored as groups of chunks (pre-fractured meshes or generated voxel/brick groups).
- At rest, chunks are held together (static or welded). A slice releases the chunks it touches, and the connected structure above them can then collapse naturally.
- Chunks fall, tumble and collide using real rigid-body physics.
- Stage 2 (only if Stage 1 feels flat): true runtime mesh slicing. Do not start this without asking.

## Tech stack

- **Rendering:** Three.js
- **Hand tracking:** MediaPipe Hands (Hand Landmarker, runs in the browser via webcam)
- **Physics:** Rapier (WASM), or cannon-es if Rapier is a problem
- **Language:** plain JavaScript (ES modules), Vite for dev server and bundling
- **Commands:** `npm install`, `npm run dev`, `npm run build`
- Ask before adding any other dependency.
- Hand model: `public/models/hand_landmarker.task` is optional. If missing, the browser downloads it from Google's CDN at runtime (needs internet). For offline use, download it from https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task into `public/models/`.
- MediaPipe wasm files are copied into `public/mediapipe/` (from `node_modules/@mediapipe/tasks-vision/wasm`).

## Project structure

```
index.html
src/
  main.js            # bootstraps renderer, tracking, physics, loop
  game.js            # game state: playing, score, combos, timer
  tracking/
    handTracker.js   # webcam + MediaPipe, outputs smoothed landmarks
    gestures.js      # fist / pinch detection with hysteresis
  input/
    mouseFallback.js # same actions via mouse for debugging
  camera/
    lookControl.js   # fist-drag turns the camera (yaw/pitch limits)
  slice/
    strokeRecorder.js  # records and draws the glowing slice line
    sliceCaster.js     # turns the stroke into 3D cutting planes
    sliceResolver.js   # finds chunks hit and releases them
  world/
    hill.js          # terrain height + mesh from a map's terrain data
    prefabs.js       # destructible object factories (house, pine, pillar...)
    mapLoader.js     # builds/disposes a scene from a map data file
  physics/
    physicsWorld.js  # Rapier setup and chunk bodies
  fx/                # particles, debris dust, screen shake, sound
  data/              # tunables: thresholds, impulse, scoring, chunk sizes
    maps/            # one data file per map
  ui/
    menu.js          # map select menu
docs/
  backlog.md
```

## Code conventions

- ES modules, `const`/`let`, small single-purpose functions, files under ~300 lines
- Fixed-timestep physics, separate from rendering
- All tunable numbers (gesture thresholds, smoothing, impulse strength, score values) live in `src/data/`, never inline
- Tracking code outputs plain data (landmarks, gesture state). Game code never touches MediaPipe directly
- Comments explain why, not what

## Maps

- Each map is a data file in `src/data/maps/` (terrain shape, sky/fog/light, and which destructible objects to scatter, with counts, sizes and point values).
- A map loader builds the scene from that data. Never hardcode map content in `main.js`.
- Maps have different destructible objects, not just different scenery.
- The player picks a map from a menu (shown on start, reopened with Esc or the Menu button).
- Current maps: Village Square (player stands in the middle of a paved square; town hall ahead, stalls, well, ringed houses, then barns/silos/windmills/fields/fences, trees at the edge), Pine Forest, Desert Ruins (wedge columns, obelisks, broken walls, statues, stepped pyramid, arches, towers), **Sunset City** (`city.js`: glass skyscrapers with glowing windows, office/apartment blocks, shops, gas station, cranes, water towers, billboards, cars, street furniture on a flat asphalt ground and paved plaza, orange sunset sky) and **Moonlit Mountain** (`mountain.js`: you stand on a snowy summit at night; shrine gates, pagodas, chalets, lodges, watchtowers, tents, bonfire, lanterns, snowmen, cairns, boulders, ice crystals, pines, birches, dead trees; stars and a moon; `settle: true` makes objects sit on the lowest point of slopes).
- New prefabs live in `world/prefabsCity.js` and `world/prefabsMountain.js` and are merged by `world/allPrefabs.js` (mapLoader imports that). Surfaces use small canvas textures from `world/textures.js` (brick, windows, planks, shingles, stone, snow, asphalt...), drawn in light greys so the material colour tints them; without a canvas (headless tests) they are skipped. A prefab's material can be a function to pick a material per chunk (e.g. random lit-window patterns).
- Map extras: `sky.stars` / `sky.moon`, `terrain.texture` + `textureRepeat`, `terrain.tint` (blend to snow with height), `plaza.texture`, `settle`.
- Object placement in a map file: `at: [[x,z]]` (exact), `ring: {r,start,end,jitterDeg,jitterR}` (evenly around the centre, facing it), or `minR/maxR` (random). Specs are placed in listed order.
- Shapes that stand tall need unstable chunking (wedges, staggered seams) and the tipping rule: cut-off parts rotate as one body around the cut, towards the swipe direction.

## Scoring and game modes (build after slicing feels good)

- Score per chunk destroyed, scaled by object type and size
- Combo multiplier for several objects cut in one slice or in quick succession
- Modes: free sandbox (no timer), timed score attack
- Respawning towns: destroyed areas regenerate after a delay or on reset

## Performance

- Cap active dynamic bodies (e.g. a few hundred); put distant or slow chunks to sleep, and remove them after a lifetime
- Run hand tracking at the webcam frame rate but keep it off the main render path where possible
- Target 60 FPS on a mid-range laptop

## Working style

- **"Do u get what i mean?" rule:** when the user asks "do u get what i mean?" (or similar), do NOT build or change anything. Reply only with what you understand: restate the idea in your own words, note anything unclear, and ask the few questions that matter. Build only after the user confirms.

- The user is an intermediate coder: explain non-obvious choices briefly, skip basics
- Keep the game runnable after every change; build in small playable steps
- Placeholder art is fine (boxes, flat colors) until slicing feels great
- Where game feel is affected (smoothing, impulse, slice width), offer 2 options instead of choosing silently
- Gesture reliability matters more than feature count

## Testing and verification

- After each change, run the game and check the browser console for errors
- Keep a `?debug` flag that shows FPS, body counts, hand landmarks and the current gesture state
- Test gesture logic with recorded landmark samples where possible, without a webcam

## Milestones

1. [x] Three.js scene: hill, camera, placeholder house and trees
2. [x] Webcam + MediaPipe tracking with a debug overlay (H toggles it)
3. [~] Gesture detection: fist, pinch done (needs real-webcam tuning); mouse fallback for slicing still to do
4. [x] Fist-drag camera turning (tune `handTurnGain` in config.js)
5. [x] Slice line drawing while pinching (right-mouse drag is the fallback); fires a `slice` DOM event with the stroke
6. [x] Slice on release: chunks cut loose with physics (screen-space line test, support graph so cut-off parts collapse)
7. [x] Scoring, combos, sandbox and timed modes, respawning objects (rules in `src/game/game.js`, numbers in config.js)
8. [x] Juice: dust puffs (`fx/dust.js`), trauma screen shake (`fx/shake.js`), synthesized WebAudio sounds (`fx/sound.js`, M mutes); tune in config.js `fx`
9. [x] Polish: first-cut warm-up, sky gradient + soft shadows + tone mapping, big-collapse bonus, bigger dust and FOV punch on big collapses. Fire spell added. Next ideas: more maps, sharing online (parked until spells and maps are done).
10. [x] Spells: lightning, earthquake (sign combo), telekinesis. Spells became one "active skill" switched by sign combos. Next ideas: gale (push wave).

- Maps must be tested for a clean start: every prefab's chunks must be connected to the ground (nothing falls before it is cut).

## Do not

- Add more spells without checking with the user first (next idea: gale)
- Start runtime mesh slicing (Stage 2) without asking
- Build menus, settings or save systems before milestone 7
- Rewrite working code for style alone
- Send or store webcam video anywhere. All tracking happens locally in the browser

## Site pages

- `index.html` is the landing page (logo text "Ameer Aqasyah" top left; centred title "Hands of Doom", tagline and Play button; map picker centred at the bottom): ONE hero section over a live Three.js render of the real game maps (`src/landing.js`). The camera stands at the player spot and turns slowly (about 2 min per turn); every 5-9 s a demo spell (slice, fire or lightning) hits a building in view, drifting motes pass by, and the map changes by itself every 16 s or when a map button is pressed (fades through black). Play opens `play.html?map=<current map>`. It pauses when the tab is hidden, uses a lower pixel ratio and no shadows on phones, and stops the motion and demos for `prefers-reduced-motion`. Look and tokens: `DESIGN.md`. Per-map camera tilt and mote colour are in `LOOK` in `landing.js`.
- The game itself is `play.html` (`/src/main.js`). `vite.config.js` builds both pages. New maps appear on the landing page automatically (the picker reads `data/maps`).
- In the game, the top-right **Menu** button (or Esc) opens the one menu: tabs **Maps** (modes and map cards) and **Spells** (sign diagrams and the combos, generated from `config.skills` by `ui/signs.js`), plus Sound mute, Back to homescreen (`index.html`) and Resume. There are no on-screen hint lines any more.
- **Graphics** (`src/fx/post.js`): Low (plain renderer) / Medium / High, picked with the "Graphics" button in the Menu and saved in localStorage (`hod.quality`, default Medium). Post-processing = MSAA HDR composer: bloom, heat haze over burning chunks (`Fire.heatPoints`), god rays from the sun disc / moon (High only), vignette finish, then OutputPass (tone mapping). Maps get a bright sun disc in the sky (`mapLoader`); `loadMap` returns `light: { dir, color, rays }`. Slow dark smoke from collapses is `Dust.emitSmoke` (not on Low). The landing page does not use post-processing.
- **Graphics ideas not built yet** (inspired by "keyword glow-up" three.js reels; ask the user first): per-object/camera motion blur on debris, reflections on the city's glass towers and car paint, a lake map with ripple simulation, volumetric cloud sky. Also parked: gale spell, more maps.
- **Cinematic level** (4th Graphics level): `fx/cinematic.js` swaps hand-drawn textures for real CC0 PBR sets (found by `texture.name`: brick, concrete, metal, asphalt, paving -> `public/pbr/*`) and lights the scene from a sunset HDRI (`public/hdr`, rotated so its sun matches the map sun). Only maps with a `cinematic` block do this (so far only **city**: `cinematic: { hdr, envIntensity, pbr }`); on other maps Cinematic = High + ACES tone mapping, ambient occlusion (GTAO), camera motion blur and film grain. Switching down restores every material. Credits are in `CREDITS.md`. Next: roll the Cinematic look out to the other four maps (each needs a `cinematic` block, and its own HDRI for night/forest/desert), then maybe per-object motion blur, glass reflections, clouds.
