# Hands of Doom

**Destroy a whole town with your bare hands.** A browser game you control with your webcam: hand signs cast spells, and everything you hit breaks apart with real physics.

### [Play it live: handsofdoom.ameeraqasyah.dev](https://handsofdoom.ameeraqasyah.dev)

![Hands of Doom home screen](docs/screenshot.png)

*Best on a desktop browser with a webcam. No webcam? The mouse and keyboard work too.*

## What it is

I wanted a stress-relief game that feels physical, so I made one where your hands are the controller. You stand in the middle of a town, forest or mountain and tear it down: slice buildings with a blade drawn in the air, set them on fire, call lightning, shake the ground, or lift rubble with telekinesis. It runs entirely in the browser, with no install and no backend.

## What I built

- **Hand tracking and gesture recognition.** MediaPipe landmarks feed my own recognizer for pinch, fist, open palm and finger signs, with hysteresis so signs don't flicker. Sign *combos* (for example rock-on, open palm, two fingers) switch the active spell.
- **Real-time destruction.** Buildings are built from thousands of chunks with a support graph, so they tip, collapse and shatter when you cut their supports. Slices, fire, lightning, an earthquake shockwave and thrown debris all feed the same destruction system.
- **Physics.** Rapier (WASM) runs rigid bodies for every loose piece, with a cap on live bodies to keep frame times steady.
- **Five maps, built in code.** Village Square, Pine Forest, Desert Ruins, Sunset City and Moonlit Mountain. Prefab buildings, procedural textures and data-driven placement, with no external art assets.
- **Graphics.** An HDR post-processing pipeline with bloom, heat haze over fires, god rays, smoke and a vignette, with Low / Medium / High quality levels so it runs on weaker machines, plus a Cinematic level (real PBR textures, image-based sunset lighting, ambient occlusion, motion blur, film grain) on the Sunset City map.
- **Polish.** Procedural sound, screen shake, dust and fire effects, scoring with combos, timed and sandbox modes, and a landing page that renders the live game as its background.
- **Deployment.** A GitHub Actions workflow builds the site and publishes it with GitHub Pages.

## Tech

JavaScript (ES modules), Three.js, Rapier (WASM), MediaPipe Hand Landmarker, Vite, GitHub Actions and GitHub Pages.

## Challenges I solved

- **Unreliable gestures.** A "call me" hand looks half like a fist to a naive detector. I match finger patterns before generic poses, and use different thresholds for entering and leaving a sign.
- **Spells that were hard to remember.** My first version gave every spell its own sign. Playtesting showed that was clumsy, so I redesigned it as one shared cast sign plus a combo to switch the active spell.
- **Heavy scenes.** The city has thousands of chunks. Prefabs are checked for floating pieces, damage from big effects is batched, and the body cap is raised only for the duration of an earthquake.
- **Testing without a GPU or webcam.** I tested physics and gestures headlessly with synthetic hand data, and checked rendering with headless Chrome.

## Controls

| Action | Hand | Mouse / keys |
| --- | --- | --- |
| Slice | Pinch, draw a line, open your hand | Right-drag |
| Turn | Fist and drag | Left-drag |
| Cast the active spell | Two fingers up | Hold `F` |
| Pick a spell | Sign combo (see the in-game Spells tab) | `1` to `4` |
| Menu, restart, mute | | `Esc`, `R`, `M` |

## Run it locally

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev      # development server
npm run build    # production build into dist/
```

The webcam only works on `localhost` or over HTTPS. Pushing to `main` deploys the site through `.github/workflows/pages.yml`.

## Author

Built by **Ameer Aqasyah**.
