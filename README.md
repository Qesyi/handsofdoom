# Hands of Doom

A stress-relief, first-person destruction game you play with your bare hands. Your webcam tracks your hands, and you tear down houses, trees and whole towns with hand-sign spells and real physics. It runs in the browser.

A game by Ameer Aqasyah.

## Play

Open the live site (add your link here), click **Play now**, and allow the webcam. You need a desktop browser with a webcam and an internet connection (the hand-tracking model is downloaded on first use). No webcam? The mouse and keyboard work too.

## Controls

| Action | Hand | Mouse / keys |
| --- | --- | --- |
| Slice | Pinch, move to draw a blade line, open your hand to cut | Right-drag |
| Turn around | Fist and drag | Left-drag |
| Cast the active spell | Two fingers up | Hold `F` and move the mouse |
| Pick a spell | Sign combo (see below) | `1` to `4` |
| Menu (maps, spells help, mute, home) | | `Esc` |
| Restart / mute / hand overlay | | `R` / `M` / `H` |

### Spells

Slicing is always on. One spell is active at a time and is cast with the same two-finger sign. Switch spell by holding each sign of its combo for a moment, one after another:

| Spell | Combo |
| --- | --- |
| Fire | Rock on, open palm, two fingers |
| Lightning | Rock on, two fingers, three fingers |
| Telekinesis | Rock on, open palm, fist |
| Earthquake | Rock on, fist, open palm (has a cooldown) |

The in-game menu (`Esc`, Spells tab) shows these with hand diagrams.

### Maps

Village Square, Pine Forest, Desert Ruins, Sunset City and Moonlit Mountain.

## Run it locally

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev      # development server
npm run build    # production build into dist/
```

The webcam only works on `localhost` or over HTTPS.

## Tech

Vite, Three.js, Rapier (WASM physics) and MediaPipe Hand Landmarker. Everything is plain JavaScript modules. See `CLAUDE.md` for the project notes and `DESIGN.md` for the landing page design.

## Deploying

Pushing to `main` builds the site and publishes it with GitHub Pages (`.github/workflows/pages.yml`). In the repository, open Settings, then Pages, and set the source to **GitHub Actions** once.
