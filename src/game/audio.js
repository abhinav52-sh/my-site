// Fully procedural WebAudio layer — no samples. One AudioContext, built lazily
// on the first resume() (browsers block autoplay before a user gesture). All
// continuous nodes (engine/rolling/drift) are created once in _buildGraph()
// and live for the session, driven purely by gain/frequency automation from
// update(); only one-shots (impact/honk/chime/tick) spin up short-lived nodes
// that disconnect onended so the node count never grows.

const LOUD = 0.7;
// Coins climb this scale, so a run of them plays a tune.
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function makeNoiseBuffer(ctx, seconds) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

export function createGameAudio() {
  let ctx = null;
  let master = null;
  let muted = true;
  let running = false;
  let noiseBuffer = null;

  let engineOsc, engineSub, engineLP, engineGain, engineSubGain;
  let pitchCurrent = 92;

  let rollSrc, rollLP, rollGain;
  let driftSrc, driftBP, driftGain;

  let lastImpactAt = -Infinity;

  function buildGraph() {
    master = ctx.createGain();
    master.gain.value = muted ? 0 : LOUD;
    master.connect(ctx.destination);

    engineOsc = ctx.createOscillator();
    engineOsc.type = 'triangle';
    engineOsc.frequency.value = 55;
    engineLP = ctx.createBiquadFilter();
    engineLP.type = 'lowpass';
    engineLP.frequency.value = 600;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineLP).connect(engineGain).connect(master);
    engineOsc.start();

    engineSub = ctx.createOscillator();
    engineSub.type = 'sine';
    engineSub.frequency.value = 27.5;
    engineSubGain = ctx.createGain();
    engineSubGain.gain.value = 0;
    engineSub.connect(engineSubGain).connect(master);
    engineSub.start();

    noiseBuffer = makeNoiseBuffer(ctx, 2);

    rollSrc = ctx.createBufferSource();
    rollSrc.buffer = noiseBuffer;
    rollSrc.loop = true;
    rollLP = ctx.createBiquadFilter();
    rollLP.type = 'lowpass';
    rollLP.frequency.value = 400;
    rollGain = ctx.createGain();
    rollGain.gain.value = 0;
    rollSrc.connect(rollLP).connect(rollGain).connect(master);
    rollSrc.start();

    driftSrc = ctx.createBufferSource();
    driftSrc.buffer = noiseBuffer;
    driftSrc.loop = true;
    driftBP = ctx.createBiquadFilter();
    driftBP.type = 'bandpass';
    driftBP.frequency.value = 750;
    driftBP.Q.value = 0.9;
    driftGain = ctx.createGain();
    driftGain.gain.value = 0;
    driftSrc.connect(driftBP).connect(driftGain).connect(master);
    driftSrc.start();

    running = true;
  }

  function resume() {
    if (!ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      ctx = new Ctx();
      buildGraph();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function update(dt, telemetry = {}) {
    if (!running) return;
    const speed01 = clamp01(telemetry.speed01 || 0);
    const throttle01 = clamp01(telemetry.throttle01 || 0);
    const drifting = !!telemetry.drifting;
    const airborne = !!telemetry.airborne;
    const now = ctx.currentTime;

    // A small electric car: silent when it stands, a soft hum that rises with speed.
    pitchCurrent += (92 + speed01 * 128 - pitchCurrent) * Math.min(1, dt * 3);
    engineOsc.frequency.setTargetAtTime(pitchCurrent, now, 0.08);
    engineSub.frequency.setTargetAtTime(pitchCurrent * 1.5, now, 0.08);
    engineLP.frequency.setTargetAtTime(320 + throttle01 * 280, now, 0.15);
    const hum = Math.min(1, speed01 * 5) * (0.022 + throttle01 * 0.025);
    engineGain.gain.setTargetAtTime(hum, now, 0.18);
    engineSubGain.gain.setTargetAtTime(hum * 0.3, now, 0.18);

    // Mostly you hear the ground going by.
    rollGain.gain.setTargetAtTime(airborne ? 0 : speed01 * 0.075, now, 0.15);
    rollLP.frequency.setTargetAtTime(220 + speed01 * 480, now, 0.15);
    driftGain.gain.setTargetAtTime(drifting && !airborne ? 0.045 : 0, now, 0.09);
  }

  // One soft note: a quick start, a long fade, and a faint overtone like a wooden bar.
  function note(freq, t0, vol, long, type = 'sine') {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + long);
    g.connect(master);
    [[1, 1, long], [3.93, 0.16, long * 0.3]].forEach(([times, part, len], i) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = type; o.frequency.value = freq * times;
      og.gain.setValueAtTime(part, t0); og.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
      o.connect(og).connect(g); o.start(t0); o.stop(t0 + len + 0.02);
      o.onended = () => { o.disconnect(); og.disconnect(); if (!i) g.disconnect(); };
    });
  }

  function setMuted(m) {
    muted = !!m;
    if (!ctx) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(muted ? 0 : LOUD, now + 0.08);
  }

  // One-shots below all early-out on !running/muted (nothing to hear) and
  // disconnect their scratch nodes onended so they don't accumulate.

  function impact(strength) {
    if (!running || muted) return;
    const now = ctx.currentTime, s = clamp01(strength);
    if (now - lastImpactAt < 0.12 || s < 0.05) return;
    lastImpactAt = now;
    note(95 + Math.random() * 30, now, 0.12 + 0.2 * s, 0.16); // a knock on wood
  }

  function honk() {
    if (!running || muted) return;
    const now = ctx.currentTime;
    [[392, 0], [523.25, 0.11]].forEach(([f, d]) => note(f, now + d, 0.13, 0.26, 'triangle')); // a friendly toot-toot
  }

  let step = 0, lastCoinAt = -Infinity;
  function chime() {
    if (!running || muted) return;
    const now = ctx.currentTime;
    step = now - lastCoinAt < 4 ? Math.min(step + 1, SCALE.length - 1) : 0;
    lastCoinAt = now;
    note(SCALE[step], now, 0.16, 0.5);
    note(SCALE[step] * 1.5, now + 0.07, 0.07, 0.6);
  }

  function tick() {
    if (!running || muted) return;
    note(660, ctx.currentTime, 0.07, 0.09);
  }

  // Silent while the page is hidden, without forgetting the mute setting.
  function hush(on) {
    if (on) ctx?.suspend(); else ctx?.resume();
  }

  function dispose() {
    if (!ctx) return;
    for (const n of [engineOsc, engineSub, rollSrc, driftSrc]) {
      try { n.stop(); } catch { /* already stopped */ }
      n.disconnect();
    }
    for (const n of [engineLP, engineGain, engineSubGain, rollLP, rollGain, driftBP, driftGain, master]) {
      n.disconnect();
    }
    ctx.close();
    ctx = null;
    running = false;
  }

  return {
    update, impact, honk, chime, tick, hush, setMuted, resume, dispose,
    get running() { return running; },
    get muted() { return muted; },
  };
}
