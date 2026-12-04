# Tony Skyrim's Pro Dragon-Board

An open-world dragon-grinding skate game in the browser.

**Play it now: [https://roberto-ryan.github.io/dragon-board-3d/](https://roberto-ryan.github.io/dragon-board-3d/)**

No install, no account. Runs on desktop, phone, or with a PlayStation controller plugged in. Everything is bundled in this repo, so it works offline once the page has loaded.

## How to play

1. Skate downhill and hit the gold ramps to build speed and bank Gnar.
2. Get near a dragon and press **C** to leap onto its spine.
3. Balance with **A** / **D** and mash **Z** / **X** to drain its Will bar. Tame all three dragons.
4. Shouts unlock as your Gnar total climbs.

## Controls

**Keyboard**

- `W` push, `S` brake, `A` / `D` steer and air-spin
- `Space` ollie (hold and release), `Shift` + `Space` nollie
- `Z` + direction flip, `X` + direction grab (hold to tweak)
- `C` grind rails and hook dragons
- `V` revert on landing
- Tap `W` / `S` manual, `W` `W` + `Space` boneless
- `Q` `E` `R` shouts, `Esc` pause

**PlayStation controller**

- Left stick or D-pad steer, push (up) and brake (down)
- Cross ollie, Square plus direction flip, Circle plus direction grab, Triangle grind and hook dragons
- L1 / R1 air spin, L2 + Cross nollie, R2 revert
- Tap up / down manual, up up + Cross boneless
- Right stick left, up, right fire shouts, Start pauses

**Touch**

On-screen stick steers and pushes, with buttons for jump, flip, grab, grind, and the three shouts.

## Running it locally

The game uses ES modules, so it needs to be served over HTTP rather than opened from the filesystem:

```
python3 -m http.server 8080
```

Then open `http://localhost:8080`. Opening `index.html` directly will fail on the import map.

## Tech

- three.js is vendored under `lib/`, loaded through an import map in `index.html`. No CDN, no network calls at runtime.
- World geometry in `world.js`, props in `props.js`, game logic and post-processing in `main.js`.
- Assets and fonts are local files in `assets/` and `fonts/`.

## Layout

```
index.html   page shell, HUD, import map
main.js      game loop, controls, scoring, bloom and post FX
world.js     terrain, ramps, water, grass
props.js     dragons and set dressing
lib/         three.js module build and addons
assets/      models and textures
fonts/       Cinzel and Rajdhani woff2 files
```
