# Signal Courier: how the game is built

The driving game at `/game/`. It stands on its own: `game/index.html` and `src/game/`, with nothing from the site's or the desktop's code. No React; plain DOM for what sits on top of the view.

## 1. What it is

A small van, a map, seven stops. Each stop is one piece of work with its own colour (the site's six, plus pale for "Say hello"), one big object on a round base, a card with Abhinav's words, a link to that work on the site, and a small room you can go inside. Anything knocked over, ten skittles, four beach balls, ramps and coins are there for fun and are never explained.

Words come only from `content.js` (and, in the thesis room, from the thesis through `worlds/thesisData.js`). Drawn data says so in the room's first hint.

## 2. Files

| File | What it does |
|---|---|
| `game/index.html` | The cover: title, one line, the van on a road. Plain HTML, so it shows before any script. The security policy allows no inline script |
| `main.js` | Puts the game under the cover and lifts it at the first frame. `mount(root)` returns its own undo |
| `game.css`, `hud.js`, `page.js` | Style, everything on top of the view, media queries and analytics |
| `engine.js` | `createGame(canvas, options)`: renderer, physics, loop, camera, going in and out of rooms, `dispose()` |
| `palette.js` | All colours |
| `look/solid.js` | The one material (see 3) and `solid(...)`, which joins coloured shapes |
| `look/forms.js`, `look/models.js` | Bevelled boxes, turned and cut-out shapes; the objects built from them (rover, helmet, miner, camera, phone, letterbox) and what stands at each stop |
| `look/ground.js`, `world.js`, `stops.js`, `car.js`, `sky.js`, `names.js`, `shapes.js` | The open world |
| `terrain.js`, `groundPhysics.js`, `zones.js`, `vehicle.js`, `autopilot.js`, `input.js` | Height and roads (one source of truth), driving, the car driving itself |
| `scenarios.js`, `worlds/*.js` | The seven rooms, built on `pocketKit()` in `worlds/common.js` |
| `coins.js`, `particles.js`, `tiremarks.js`, `audio.js` | Extras. Sound is off until asked for |

## 3. How it is drawn

- One `ShaderMaterial` for every object, lit per vertex by one sun. No lights, no tone mapping, no post-processing.
- The ground is one mesh. Its shader picks the region colour, roads, pads and lake from a small baked texture. Shadows of fixed things are baked into a canvas once; the car's is worked out in the shader; things you can knock over use flat stencil shadows.
- Rooms have a real 1024 px shadow map, drawn by `kit.finish(camera)`, which every room calls once per frame.
- The map in the corner is a 2D canvas painted from the same data (`game.map.picture(size)`).
- Quality is one setting, the pixel ratio. Slow frames step it down; software rendering starts at the bottom.
- Shaders are compiled together before the first frame (`compileAsync`). Rooms are built one at a time while the car stands still.

## 4. Rules that came from real bugs

- **Dispose everything**: every geometry, material, texture, body, listener and timer. A room shares nothing with the open world.
- **Transparent materials need `depthWrite: false`.**
- **Do not call `camera.setViewOffset()`** to shift a picture: it overwrites the aspect. Set `camera.view` (see `makeStageCamera`).
- **`terrainHeight()` is the only source of height.** Mesh, physics, plants and ramps all sample it.
- **The cover colour takes 340 ms**: `COVER_MS` in `engine.js` and `.swap` in `game.css` must agree.
- **Import three by name**, never `* as THREE`, or the whole library ships. Do not import `src/utils/useReducedMotion.js` here: it brings React.
- A click must not leave a button focused, because the space bar is the brake (`press()` in `hud.js`).

## 5. Checking it

`npx vite --port 4220`, then `/game/`.

- `?debug` puts `window.__COURIER_DEBUG__` on the page (`teleportTo(id)`, `enter(id)`, `exit()`, `setRung(n)`, `frameStats()`, `renderInfo`, `labels()`) and `__COURIER_REMOUNT__()`, which takes the game down and puts it up again. `?intro=0` skips the opening view. `?bench` measures frames with the graphics chip included.
- `labels()` lists every label drawn in a room; `textWidth` must never exceed `room`.
- Look at 1440x900, 390x844 with touch, 360 wide, 844x390, and reduced motion. Go in and out of every room.

## 6. Adding a stop

Add the chapter to `content.js` (its `pos` makes the pad and the road), a colour in `palette.js`, a name and link in `look/names.js`, an object in `HERO` in `look/models.js`, a planting row in `look/world.js`, and a room in `worlds/` listed in `scenarios.js`.

## 13. What not to do

- No lights, bloom, blur, grain or glow. No square grid on the ground.
- No numbers in a drawing unless they are from the thesis or `content.js`.
- No panel or control that needs explaining.
