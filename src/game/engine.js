import { PerspectiveCamera, Raycaster, Scene, Vector3, WebGLRenderer } from 'three';
import { ContactMaterial, Material, SAPBroadphase, Vec3, World } from 'cannon-es';
import { FAR, HUE, INK, SUNNY, TEXT, color, css, deep } from './palette.js';
import { CHAPTERS } from './content.js';
import { WORLD } from './terrain.js';
import { createEnv } from './look/solid.js';
import { buildSky } from './look/sky.js';
import { buildWorld } from './look/world.js';
import { buildStops } from './look/stops.js';
import { buildCarVisual } from './look/car.js';
import { MAP_SPAN, regionAt } from './look/ground.js';
import { STOPS } from './look/names.js';
import { buildVehicle } from './vehicle.js';
import { buildCoins } from './coins.js';
import { createParticles } from './particles.js';
import { createTireMarks } from './tiremarks.js';
import { createAutopilot } from './autopilot.js';
import { createGameAudio } from './audio.js';
import { attachInput } from './input.js';
import { buildPocketWorld, POCKET_IDS } from './scenarios.js';
import { labelReport } from './worlds/common.js';

// The whole game behind one call: renderer, open world, physics, the frame
// loop, the pocket worlds, and a small store the HUD listens to. Everything it
// makes is released by dispose(), so it can be mounted and unmounted freely.

const TOP_SPEED = 28;       // m/s, roughly; normalises camera and sound
const COVER_MS = 340;       // how long the coloured cover takes to close or open (game.css)
const IDLE = { throttle: 0, steer: 0, brake: false, boost: false };

export function createGame(canvas, { reducedMotion = false, coarsePointer = false } = {}) {
  const query = new URLSearchParams(window.location.search);
  const createdAt = performance.now();

  // --- Renderer. Colours are drawn exactly as written: no tone mapping, no
  // lights, no shadow maps, no post-processing.
  const nativeDpr = Math.min(window.devicePixelRatio || 1, 2);
  const renderer = new WebGLRenderer({ canvas, antialias: nativeDpr < 2, stencil: true, powerPreference: 'high-performance' });
  renderer.info.autoReset = true;
  // The pixel ratio is the one quality setting. Slow frames step it down;
  // after a long smooth stretch it may step back up, twice at most.
  renderer.debug.checkShaderErrors = query.has('debug');
  const ladder = [nativeDpr, 1.5, 1.25, 1, 0.8, 0.65].filter((v, i) => i === 0 || v < nativeDpr);
  let rung = 0, slowFor = 0, smoothFor = 0, climbs = 2;
  const setRung = (r) => {
    rung = r;
    renderer.setPixelRatio(ladder[r]);
    worldObj.setThin(ladder[r] < 1);
    particles.setHeight(canvas.clientHeight * ladder[r], camera.fov);
    slowFor = smoothFor = 0;
  };

  const scene = new Scene();
  scene.background = color(FAR);
  const env = createEnv();
  const camera = new PerspectiveCamera(56, 1, 0.3, 1200);
  const sky = buildSky(scene);

  // --- Physics.
  const physics = new World({ gravity: new Vec3(0, -24, 0), allowSleep: true });
  physics.broadphase = new SAPBroadphase(physics);
  physics.defaultContactMaterial.friction = 0.3;
  const groundMaterial = new Material('ground'), wheelMaterial = new Material('wheel'), propMaterial = new Material('prop');
  physics.addContactMaterial(new ContactMaterial(groundMaterial, wheelMaterial, { friction: 0.9, restitution: 0, contactEquationStiffness: 1000 }));
  physics.addContactMaterial(new ContactMaterial(groundMaterial, propMaterial, { friction: 0.4, restitution: 0.25 }));

  const stops = buildStops(scene, physics, { env, plinthMaterial: propMaterial });
  const worldObj = buildWorld(scene, physics, { env, groundMaterial, propMaterial, coarsePointer, extraCasters: stops.casters() });
  const coins = buildCoins(scene, { pois: worldObj.pois, env });
  const car = buildVehicle(physics, wheelMaterial, { makeVisual: (dims) => buildCarVisual(env, dims) });
  scene.add(car.group);
  const particles = createParticles(scene);
  const tireMarks = createTireMarks(scene);
  const autopilot = createAutopilot(CHAPTERS);
  const audio = createGameAudio();
  const input = attachInput(canvas, { coarsePointer });

  // --- The store the HUD reads. Only changes on events, never per frame.
  const state = {
    mode: 'world',        // or 'pocket'
    cover: null,          // the colour of the cover while it is closed, else null
    stop: null,           // the stop the car is at: { id, title, lines, color }
    autopilot: null,      // id of the stop it is driving to
    driven: false,        // the visitor has driven at least a little
    muted: true,
    coins: coins.getState(),
    found: false,         // a coin was picked up on this visit
    hint: null, action: null, card: null, progress: null, parts: null, // a pocket world's own
  };
  let snapshot = { ...state };
  const listeners = new Set(), frameListeners = new Set();
  const emit = (patch) => { Object.assign(state, patch); snapshot = { ...state }; listeners.forEach((l) => l(snapshot)); };
  const publicStop = (id) => {
    const ch = CHAPTERS.find((c) => c.id === id);
    return { id, title: ch.title, lines: ch.lines, color: css(HUE[id]) };
  };

  const timers = new Set();
  const after = (ms, fn) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
  const cancel = (id) => { clearTimeout(id); timers.delete(id); };

  // --- Pocket worlds: one small scene per stop, built once and kept. The open
  // world simply is not stepped while one is showing.
  const pockets = new Map();
  let pocket = null, pocketT = 0, pocketAction = null, cardTimer = 0;
  const raycaster = new Raycaster();
  const ctx = {
    renderer,
    showCard(card, ms = 9000) {
      audio.tick();
      cancel(cardTimer);
      emit({ card });
      cardTimer = after(ms, () => emit({ card: null }));
    },
    setProgress(progress) { emit({ progress }); },
    setParts(parts) { emit({ parts }); },
  };
  const getPocket = (id) => {
    if (!pockets.has(id)) {
      const p = buildPocketWorld(id, ctx);
      pockets.set(id, p);
      p.camera.aspect = camera.aspect;
      p.camera.updateProjectionMatrix();
      renderer.compile(p.scene, p.camera);
    }
    return pockets.get(id);
  };
  // Closes the cover, runs `swap` behind it, opens it again.
  function behindCover(coverColor, swap) {
    if (state.cover) return;
    emit({ cover: coverColor });
    after(reducedMotion ? 30 : COVER_MS, () => { swap(); after(60, () => emit({ cover: null })); });
  }
  function enter(id) {
    if (state.mode !== 'world' || !POCKET_IDS.includes(id)) return;
    autopilot.cancel();
    behindCover(css(HUE[id]), () => {
      pocket = getPocket(id);
      pocketT = 0;
      emit({ mode: 'pocket', autopilot: null, hint: pocket.hud().hint, progress: pocket.progress?.() || null, parts: pocket.parts?.list() || null, action: null, card: null, stop: publicStop(id) });
    });
  }
  function exit() {
    if (state.mode !== 'pocket') return;
    behindCover(state.stop.color, () => {
      pocket = null; pocketAction = null;
      cancel(cardTimer);
      emit({ mode: 'world', hint: null, action: null, card: null, progress: null, parts: null });
    });
  }

  // --- Driving helpers.
  const at = car.chassisBody.position;
  const fwd = new Vector3(0, 0, -1), up = new Vector3();
  const place = (x, y, z, yaw) => {
    at.set(x, y, z);
    car.chassisBody.velocity.setZero();
    car.chassisBody.angularVelocity.setZero();
    car.chassisBody.quaternion.setFromEuler(0, yaw, 0);
  };
  function resetCar() {
    autopilot.cancel();
    car.reset();
    worldObj.tidy();
    emit({ autopilot: null });
  }
  function driveTo(id) {
    if (state.mode !== 'world' || state.cover) return;
    const same = autopilot.active && autopilot.targetId === id;
    autopilot.cancel();
    if (!same) autopilot.start(id, at.x, at.z);
    emit({ autopilot: autopilot.active ? autopilot.targetId : null, driven: true });
  }
  const onBump = (e) => {
    const hit = Math.abs(e.contact.getImpactVelocityAlongNormal());
    if (hit < 2) return;
    audio.impact(Math.min(1, hit / 12));
    if (!reducedMotion) { shake = 1; shakeAmp = 0.05 * Math.min(1, hit / 12); }
  };
  car.chassisBody.addEventListener('collide', onBump);

  // --- Camera: behind and above the car, easing after its heading. The game
  // opens on a wide view of the land and comes down to the car.
  const camFwd = new Vector3(0, 0, -1), want = new Vector3(), aim = new Vector3(), wide = new Vector3(), camAt = new Vector3(0, 9, 14);
  let zoom = 1, shake = 0, shakeAmp = 0;
  let opening = reducedMotion || query.get('intro') === '0' ? 0 : 1;
  let holding = opening > 0; // the wide view waits until the page's cover has gone
  function updateCamera(dt) {
    camFwd.lerp(fwd, reducedMotion ? 1 : 1 - Math.pow(0.03, dt)).setY(0).normalize();
    const speed = Math.min(1, car.speed / TOP_SPEED);
    // on an upright phone it stands further back until the car moves, so the whole name fits
    const rest = camera.aspect < 1 && !state.driven ? 1.85 : 1;
    zoom += (rest + speed * 0.22 - zoom) * Math.min(1, dt * 2);
    const back = zoom * (camera.aspect < 1 ? 1.3 : 1);
    want.set(at.x, at.y + 7.2 * back, at.z).addScaledVector(camFwd, -12.5 * back);
    camAt.lerp(want, reducedMotion ? 1 : 1 - Math.pow(0.0015, dt));
    camera.position.copy(camAt);
    aim.set(at.x, at.y + 1, at.z).addScaledVector(camFwd, 7.5);
    if (opening > 0) {
      if (!holding) opening = Math.max(0, opening - dt / (state.driven ? 0.8 : 2.4));
      const k = opening * opening * (3 - 2 * opening);
      camera.position.lerp(wide.set(-34, 74, 96), k);
      aim.lerp(wide.set(0, 0, -14), k);
    }
    if (shake > 0) {
      shake = Math.max(0, shake - dt * 8);
      camera.position.x += (Math.random() - 0.5) * 2 * shakeAmp * shake;
      camera.position.y += (Math.random() - 0.5) * 2 * shakeAmp * shake;
    }
    camera.lookAt(aim);
  }

  // --- One frame of the open world.
  let airFor = 0, squash = 0, markFor = 0, upsideFor = 0, warmFor = 0;
  const wheelAt = new Vector3();
  const warm = POCKET_IDS.slice();
  function worldFrame(dt) {
    if (input.pollReset()) resetCar();
    if (input.pollEnter() && state.stop) enter(state.stop.id);
    input.pollExit(); input.pollTap();

    let controls = input.getControls();
    if (holding) controls = IDLE;
    const active = controls.throttle !== 0 || controls.steer !== 0 || controls.brake;
    if (active && !state.driven) emit({ driven: true });

    fwd.set(0, 0, -1).applyQuaternion(car.chassisBody.quaternion);
    up.set(0, 1, 0).applyQuaternion(car.chassisBody.quaternion);
    const flat = Math.hypot(fwd.x, fwd.z);
    if (flat > 0.05) fwd.set(fwd.x / flat, 0, fwd.z / flat);

    if (autopilot.active) {
      if (active) autopilot.cancel();
      else {
        controls = autopilot.update(dt, { x: at.x, z: at.z, fx: fwd.x, fz: fwd.z, speed: car.speed, upY: up.y }) || controls;
        const lift = autopilot.takeLift();
        if (lift) place(lift.x, 1.2, lift.z, Math.atan2(-lift.fx, -lift.fz));
      }
      if (!autopilot.active) emit({ autopilot: null });
    }
    car.drive(controls, dt);

    // On its roof or its side for a second: put it back on its wheels.
    upsideFor = up.y < 0.4 && car.speed < 3 ? upsideFor + dt : 0;
    if (upsideFor > 1) { upsideFor = 0; place(at.x, at.y + 1.4, at.z, Math.atan2(-fwd.x, -fwd.z)); }

    if (input.pollHonk()) {
      audio.honk();
      worldObj.ground.ring(at.x, at.z);
      for (const { body } of worldObj.props) {
        const dx = body.position.x - at.x, dz = body.position.z - at.z, d = Math.hypot(dx, dz);
        if (d > 13 || d < 0.01) continue;
        const s = (1 - d / 13) * 7;
        body.wakeUp();
        body.velocity.set(body.velocity.x + (dx / d) * s, body.velocity.y + 4, body.velocity.z + (dz / d) * s);
        body.angularVelocity.set((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5);
      }
    }

    physics.step(1 / 60, dt, 5);

    // The edge of the map gives, it is not a wall.
    const r = Math.hypot(at.x, at.z);
    if (r > WORLD.BOUNDARY_R) {
      const nx = at.x / r, nz = at.z / r, v = car.chassisBody.velocity, out = v.x * nx + v.z * nz;
      at.x = nx * WORLD.BOUNDARY_R; at.z = nz * WORLD.BOUNDARY_R;
      if (out > 0) { v.x -= nx * out * 1.1; v.z -= nz * out * 1.1; }
    }
    car.sync();

    const airborne = !car.vehicle.wheelInfos.some((w) => w.isInContact);
    if (!airborne && airFor > 0.4 && !reducedMotion) squash = 1;
    airFor = airborne ? airFor + dt : 0;
    squash = Math.max(0, squash - dt * 3.4);
    car.group.scale.y = 1 - 0.2 * Math.sin(squash * Math.PI) * squash;

    env.uCar.value.copy(at);
    worldObj.ground.carDir.set(fwd.x, fwd.z);
    worldObj.update(dt, at, reducedMotion);
    updateCamera(dt);
    sky.update(camera);

    const id = stops.update(at, camera, dt, reducedMotion);
    worldObj.ground.setActive(id, dt);
    const shown = id && id !== 'intro' ? id : null;
    if ((state.stop?.id || null) !== shown && !state.cover) emit({ stop: shown && publicStop(shown) });

    const picked = coins.update(dt, at, reducedMotion);
    if (picked.length) {
      audio.chime();
      if (!reducedMotion) picked.forEach((c) => particles.burst(c.x, c.y, c.z, SUNNY));
      emit({ coins: coins.getState(), found: true });
    }

    if (!reducedMotion && !airborne) {
      const speed = car.speed;
      if (speed > 5 && Math.random() < Math.min(0.5, speed / 45) * (car.drifting ? 2 : 1) * dt * 60) {
        car.rearWheelWorldPos(Math.random() < 0.5 ? 'left' : 'right', wheelAt);
        const c = Math.hypot(at.x, at.z) < 17 ? TEXT : deep(regionAt(at.x, at.z).color, 0.12);
        particles.puff(wheelAt.x, wheelAt.y - 0.35, wheelAt.z, fwd.x, fwd.z, c);
      }
      markFor += dt;
      if (car.drifting && markFor > 0.05) {
        markFor = 0;
        for (const side of ['left', 'right']) {
          car.rearWheelWorldPos(side, wheelAt);
          tireMarks.drop(wheelAt.x, wheelAt.y - 0.47, wheelAt.z, fwd.x, fwd.z);
        }
      }
    }
    tireMarks.update(dt);
    particles.update(dt);
    audio.update(dt, { speed01: Math.min(1, car.speed / TOP_SPEED), throttle01: Math.abs(controls.throttle), drifting: car.drifting, airborne });
    renderer.render(scene, camera);

    // Build the pocket worlds ahead of time while the car is standing still,
    // the one it is parked at first.
    warmFor = car.speed < 1 && !opening && !state.cover ? warmFor + dt : 0;
    if (warm.length && warmFor > 0.5) {
      warmFor = 0;
      const next = warm.includes(shown) ? shown : warm[0];
      warm.splice(warm.indexOf(next), 1);
      getPocket(next);
    }
  }

  // --- One frame of a pocket world.
  function pocketFrame(dt) {
    if (input.pollExit()) exit();
    input.pollEnter(); input.pollReset(); input.pollHonk();
    pocketT += dt;
    const tap = input.pollTap();
    if (tap && pocket.onPointerDown) {
      raycaster.setFromCamera(tap, pocket.camera);
      pocket.onPointerDown(raycaster);
    }
    pocket.update(dt, pocketT, input.getControls(true));
    pocketAction = pocket.getAction?.() || null;
    const hint = pocket.hud().hint || null, action = pocketAction?.label || null;
    if (hint !== state.hint || action !== state.action) emit({ hint, action });
    renderer.render(pocket.scene, pocket.camera);
  }

  // --- The loop.
  let raf = 0, last = 0, firstFrameAt = 0;
  const times = new Float32Array(600);
  let timeCount = 0;
  const bench = query.has('bench'), benchPixel = new Uint8Array(4);
  let benchMs = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const raw = last ? (now - last) / 1000 : 0.016;
    last = now;
    times[timeCount++ % times.length] = raw * 1000;

    // Only look at steady frames: a single long one is a hiccup, not a trend.
    if (raw < 1 && !opening) {
      slowFor = raw > 0.0215 ? slowFor + Math.min(raw, 0.3) : Math.max(0, slowFor - raw * 2);
      smoothFor = raw < 0.018 ? smoothFor + raw : 0;
      if (slowFor > 1.2 && rung < ladder.length - 1) setRung(rung + 1);
      else if (smoothFor > 12 && rung > 0 && climbs > 0) { climbs--; setRung(rung - 1); }
    }

    const t0 = bench ? performance.now() : 0;
    const dt = Math.min(0.05, raw);
    if (pocket) pocketFrame(dt); else worldFrame(dt);
    if (bench) { // waits for the GPU, so the time includes drawing. Never on for visitors.
      const gl = renderer.getContext();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, benchPixel);
      benchMs += (performance.now() - t0 - benchMs) * 0.1;
    }
    if (!firstFrameAt) { firstFrameAt = performance.now(); emit(); }
    frameListeners.forEach((l) => l());
  }
  const start = () => { if (!raf && built) { last = 0; raf = requestAnimationFrame(frame); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const onVisibility = () => { if (document.hidden) { stop(); audio.hush(true); } else { start(); audio.hush(false); } };
  document.addEventListener('visibilitychange', onVisibility);
  // The shaders are all built at once, off the main thread where the browser
  // can, before the first frame asks for them one by one.
  let built = false, gone = false, building = null;
  const open = () => { building = renderer.compileAsync(scene, camera).catch(() => {}).then(() => { built = true; if (!gone && !document.hidden) start(); }); };

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    for (const c of [camera, ...[...pockets.values()].map((p) => p.camera)]) { c.aspect = w / h; c.updateProjectionMatrix(); }
    particles.setHeight(h * ladder[rung], camera.fov);
  };
  // A computer drawing this without a graphics chip starts at the bottom.
  const chip = String(renderer.getContext().getParameter(renderer.getContext().RENDERER));
  setRung(/swiftshader|llvmpipe|software|basic render/i.test(chip) ? ladder.length - 1 : 0);
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas);
  resize();

  return {
    start: open,
    subscribe(l) { listeners.add(l); return () => listeners.delete(l); },
    onFrame(l) { frameListeners.add(l); return () => frameListeners.delete(l); },
    getSnapshot: () => snapshot,
    get ready() { return firstFrameAt > 0; },
    // The page's cover has lifted: come down to the car.
    begin() { holding = false; },
    enter, exit, driveTo, resetCar,
    setMuted(muted) { if (!muted) audio.resume(); audio.setMuted(muted); emit({ muted }); },
    pickPart(id) { if (pocket && !state.cover) pocket.parts?.pick(id); },
    runAction() { pocketAction?.run(); },
    dismissCard() { cancel(cardTimer); emit({ card: null }); },
    getStick: input.getStick,
    map: {
      picture: worldObj.ground.map, // (size) => a round canvas
      span: MAP_SPAN,
      stops: STOPS.map((s) => { const [x, z] = CHAPTERS.find((c) => c.id === s.id).pos; return { ...s, x, z, color: css(HUE[s.id]) }; }),
      car: () => ({ x: at.x, z: at.z, turn: Math.atan2(fwd.x, -fwd.z) }),
    },

    // Exposed as window.__COURIER_DEBUG__ only with ?debug in the address.
    _debug: {
      scene, camera, renderer, car, autopilot, state, enter, exit, driveTo, resetCar, coins, env,
      labels: labelReport,
      chapters: CHAPTERS,
      ink: INK,
      get mode() { return state.mode; },
      get pocket() { return pocket; },
      get props() { return worldObj.props; },
      get dpr() { return ladder[rung]; },
      setRung(r) { climbs = 0; setRung(Math.min(r, ladder.length - 1)); },
      get warmLeft() { return warm.length; },
      get firstFrameMs() { return firstFrameAt ? firstFrameAt - createdAt : 0; },
      get benchMs() { return benchMs; },
      get carPos() { return { x: at.x, y: at.y, z: at.z }; },
      get speed() { return car.speed; },
      get renderInfo() { return { ...renderer.info.render, ...renderer.info.memory }; },
      frameStats(n = 300) {
        const k = Math.min(n, timeCount, times.length), out = [];
        for (let i = 1; i <= k; i++) out.push(times[(timeCount - i) % times.length]);
        out.sort((a, b) => a - b);
        return { frames: k, p50: out[k >> 1], p95: out[Math.floor(k * 0.95)], max: out[k - 1] };
      },
      teleport(x, z, yaw = 0) { place(x, 1.2, z, yaw); camFwd.set(-Math.sin(yaw), 0, -Math.cos(yaw)); camAt.set(x, 8, z).addScaledVector(camFwd, -12); },
      teleportTo(id) { const [x, z] = CHAPTERS.find((c) => c.id === id).pos; this.teleport(x, z + 7); },
    },

    dispose() {
      gone = true;
      stop();
      timers.forEach(clearTimeout);
      timers.clear();
      document.removeEventListener('visibilitychange', onVisibility);
      watcher.disconnect();
      car.chassisBody.removeEventListener('collide', onBump);
      input.detach();
      listeners.clear();
      frameListeners.clear();
      audio.dispose();
      pockets.forEach((p) => p.dispose());
      pockets.clear();
      scene.remove(car.group);
      const release = () => {
        for (const part of [car, coins, particles, tireMarks, worldObj, stops, sky]) part.dispose();
        renderer.dispose();
      };
      // three keeps asking the materials whether they are built: let it finish.
      if (building && !built) building.then(release); else release();
    },
  };
}
