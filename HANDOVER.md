# HANDOVER — ZORG OS office, 3D rebuild

The office scene is a real three.js scene now (WebGL), not a picture. The rest of the
app (board, gate, tour, netlify config) is untouched.

## What is where

- `office3d.js` — the whole 3D scene, one plain IIFE script. Loaded as a normal
  `<script>` (not a module); it imports three.js itself with a dynamic
  `import('./three.module.min.js')` and exposes `window.Scene` / `window.Scene3D`.
- `three.module.min.js` — three.js r170, sits next to `index.html` so it loads offline.
- `addons/` — the three.js post-processing modules (EffectComposer, RenderPass, UnrealBloomPass,
  OutputPass and their shaders). `index.html` carries an import map so `three` resolves to the
  local file; if the addons fail to load the scene still renders, just without bloom.
- `scene.js` — the SVG fallback. `office3d.js` mounts into the same host element; if WebGL
  is unavailable it falls back to `scene.js`, so the page still works on old devices.
- `index.html` — the room host div carries `class="room3d"`; script order is
  `scene.js`, `office3d.js`, `app.js`, `ui.js`, `board.js`.
- `styles.css` — the 3D block is appended at the end (`.room3d`, `.scene3d-ui`,
  `.station`, `.scene3d-vig`, `.scene3d-grain`).
- `3d/` — the old reference scene, kept only for reference. Not loaded.

## The room

One floor plate, 6.0 m x 10.2 m, walls 2.86 m, no ceiling (the camera looks down into it).

- z -7.0 … -5.0 — balcony over the bay: deck, glass rail with timber cap, two loungers,
  low table, two palms, string lights along the far rail.
- z -5.0 … -2.4 — meeting room across the full width: glass partitions, long table with
  eight chairs, three pendant lamps, papers, glass wall to the balcony.
- z -2.4 … +3.6 — four desk rows in three columns (11 stations), each with a monitor that
  tilts back toward the camera so the screen is readable from above, a keyboard, a mug,
  a chair and a person.
- +z end — coffee bar on the right wall (espresso machine, grinder, cups, shelf, two
  stools, warm under-counter strip) and a lounge corner on the left (sofa, coffee table,
  floor lamp, rug, plant).
- Outside: a navy bay with a wave texture, a dusk sky, and a low far shore of warm lights.

## Camera

`solveCam()` fits a bounding box for the current view and places the camera on a fixed
direction vector; the default view is a steep look-down (elevation about 65 deg) biased so
the near floor edge sits on the bottom edge of the panel. Three views:

- `all` (default) — the whole floor.
- `meet` — a hand-set camera over the meeting room.
- `balcony` — a fitted camera looking out over the deck to the bay.

URL overrides for tuning, all optional:
`?cx=&cy=&cz=` (default view direction), `?mx=&my=&mz=&ml=&mz2=` (meeting room camera
position/target), `?bx=&by=&bz=` (balcony direction), `?z=` (default-view fill factor),
`?view=all|meet|balcony`, `?debug=1`.

## Known gaps

- Verified in headless Chrome with SwiftShader only; not yet seen on a real phone GPU.
  The scene is about 280 draw calls and one shadow map, which should be fine, but check
  frame rate on a mid-range Android.
- The bay is a painted backdrop (texture planes) fading into fog, not water simulation.
- Bloom is one pass at screen resolution; on a very weak phone it is the first thing to drop.
- The people are silhouettes on purpose: no faces, so nobody reads as a cartoon at this camera.
- Screen textures are drawn on canvas; the text on them is decorative, not real content.
- The desk rows are dense; at 360 px the far row is small. That is the trade for showing
  the whole floor.


## Balcony plate (latest)
The balcony background is a real photograph of Stanley Bridge (Pexels 17408308, see media/LICENCE.md), turned into a slow push-in video. It is a full-bleed DOM video behind the transparent WebGL canvas; the 3D deck and rail sit in front. The modelled bridge is hidden in the balcony view (userData.plate). The shipped live build has the balcony tab removed; re-enable it by restoring the button in ui.js buildRoomSwitch and `balcony` in the view regex in office3d.js. HORIZON=0.63, SC=1.25 in layoutPlate().

## Walk mode + screens (new)
- Tab "امشي" (view=walk): eye-level camera (y 1.62, fov 72). Hold the four arrows to walk, drag the scene to look, tap any monitor to open it. Desks were re-spaced (x +-1.85, rows 1.65 apart) so there are aisles. Collision rects are in `walkRects()` in office3d.js.
- `screens.js`: animated simulated screens (`ZScreen.draw`) used both for the in-scene monitor textures (redrawn 5x/s) and for the tap viewer. All content is invented demo text, labelled so in the viewer. No data feed.
- Test hooks: ?view=walk&still=1&wx=&wz=&wy=&wp= (pose), &tap=x,y (tap), &sv=<id> (open viewer), &tapdbg=1.
