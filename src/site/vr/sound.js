// Every sound is made here, quietly, and comes from where the thing is.
// All notes are from one five-note scale, so any two of them agree.
const STEPS = [0, 2, 4, 7, 9];
export const tone = (n) => 146.83 * 2 ** (Math.floor(n / 5) + STEPS[((n % 5) + 5) % 5] / 12);

export const makeSound = () => {
  let ctx; try { ctx = new AudioContext(); } catch { ctx = null; }
  if (!ctx) { const none = () => {}; return { on: false, toggle: none, note: none, chord: none, air: none, loop: () => ({ set: none, stop: none }), pad: none, listen: none, rest: none, close: none }; }
  const master = ctx.createGain(), limit = ctx.createDynamicsCompressor(), room = ctx.createConvolver(), wet = ctx.createGain();
  const LOUD = 0.85; let on = true; try { on = localStorage.getItem('vr-sound') !== 'off'; } catch { /* on */ }
  master.gain.value = on ? LOUD : 0; limit.threshold.value = -14; limit.ratio.value = 5; master.connect(limit).connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  { const n = Math.floor(ctx.sampleRate * 1.6), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { low += ((Math.random() * 2 - 1) - low) * 0.35; d[i] = low * (1 - i / n) ** 3; } } room.buffer = b; }
  wet.gain.value = 0.5; room.connect(wet).connect(master);

  const place = (node, at, t = 0) => { const { positionX: x, positionY: y, positionZ: z } = node; if (x) { [x, y, z].forEach((a, i) => (t ? a.setTargetAtTime(at[i], ctx.currentTime, t) : (a.value = at[i]))); } else node.setPosition(...at); };
  const outlet = (at, echo = 0.3) => { // a place in the room to play from
    const gain = ctx.createGain(), send = ctx.createGain(); let last = gain, spot = null; send.gain.value = echo;
    if (at) { spot = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 0.9, rolloffFactor: 0.9 }); place(spot, at); gain.connect(spot); last = spot; }
    last.connect(master); last.connect(send).connect(room);
    return { gain, spot, drop() { gain.disconnect(); spot?.disconnect(); send.disconnect(); } };
  };
  let busy = 0; // a few dozen voices at most
  const it = {
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('vr-sound', on ? 'on' : 'off'); } catch { /* this visit */ } master.gain.setTargetAtTime(on ? LOUD : 0, ctx.currentTime, 0.05); },
    // one soft note, like a wooden bar
    note(f, { at, vol = 0.09, long = 0.5, delay = 0, type = 'sine', to = 0, echo = 0.35, bright = 0.14 } = {}) {
      if (!on || busy > 40) return; busy++;
      const o = outlet(at, echo), t = ctx.currentTime + delay, g = o.gain.gain; g.setValueAtTime(0.0001, t); g.exponentialRampToValueAtTime(vol, t + 0.008); g.exponentialRampToValueAtTime(0.0001, t + long);
      [[1, 1, long], ...(bright ? [[3.93, bright, long * 0.25]] : [])].forEach(([k, part, l], i) => {
        const v = ctx.createOscillator(), a = ctx.createGain(); v.type = type; v.frequency.setValueAtTime(f * k, t); if (to) v.frequency.exponentialRampToValueAtTime(to * k, t + long);
        a.gain.setValueAtTime(part, t); a.gain.exponentialRampToValueAtTime(0.0001, t + l); v.connect(a).connect(o.gain); v.start(t); v.stop(t + l + 0.03);
        if (!i) v.onended = () => { busy--; setTimeout(o.drop, 60); };
      });
    },
    chord(steps, o = {}) { steps.forEach((n, i) => it.note(tone(n), { long: 0.9, vol: 0.07, ...o, delay: (o.delay || 0) + i * (o.gap ?? 0.09) })); },
    // moving air: a whoosh, a thud, a click
    air({ at, vol = 0.12, long = 0.3, from = 900, to = 300, q = 0.8, type = 'bandpass', delay = 0, echo = 0.3 } = {}) {
      if (!on || busy > 40) return; busy++;
      const o = outlet(at, echo), t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + long);
      o.gain.gain.setValueAtTime(0.0001, t); o.gain.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.12, long * 0.3)); o.gain.gain.exponentialRampToValueAtTime(0.0001, t + long);
      s.connect(f).connect(o.gain); s.start(t, Math.random()); s.stop(t + long + 0.02); s.onended = () => { busy--; o.drop(); };
    },
    // something that goes on until it is stopped: set(volume, pitch, place)
    loop({ at, type = 'noise', f = 400, q = 0.7, echo = 0.2 }) {
      const o = outlet(at, echo), filter = ctx.createBiquadFilter(); let src; filter.type = type === 'noise' ? 'bandpass' : 'lowpass'; filter.Q.value = q; filter.frequency.value = type === 'noise' ? f : f * 4;
      if (type === 'noise') { src = ctx.createBufferSource(); src.buffer = noise; src.loop = true; } else { src = ctx.createOscillator(); src.type = type; src.frequency.value = f; }
      o.gain.gain.value = 0; src.connect(filter).connect(o.gain); src.start();
      return {
        set(vol, pitch, where) { const t = ctx.currentTime; o.gain.gain.setTargetAtTime(vol, t, 0.12); if (pitch) (type === 'noise' ? filter : src).frequency.setTargetAtTime(pitch, t, 0.1); if (where && o.spot) place(o.spot, where, 0.05); },
        stop() { o.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.15); setTimeout(() => { try { src.stop(); } catch { /* closed */ } o.drop(); }, 900); },
      };
    },
    listen(p, f, u) { const l = ctx.listener; if (l.positionX) { [l.positionX, l.positionY, l.positionZ, l.forwardX, l.forwardY, l.forwardZ, l.upX, l.upY, l.upZ].forEach((a, i) => { a.value = [...p, ...f, ...u][i]; }); } else { l.setPosition(...p); l.setOrientation(...f, ...u); } },
    rest(quiet) { (quiet ? ctx.suspend() : ctx.resume()).catch(() => {}); },
    close() { ctx.close().catch(() => {}); },
  };
  // The background: three long tones that slowly swell, a different three in each place.
  const low = ctx.createBiquadFilter(), bed = ctx.createGain(); low.type = 'lowpass'; low.frequency.value = 620; bed.gain.value = 0; bed.gain.setTargetAtTime(0.032, ctx.currentTime, 2.5); low.connect(bed); bed.connect(master); bed.connect(room);
  const voices = [0, 1, 2].map((i) => { const v = ctx.createOscillator(), g = ctx.createGain(), swell = ctx.createOscillator(), depth = ctx.createGain(); v.type = i ? 'sine' : 'triangle'; g.gain.value = 0.5; swell.frequency.value = 0.05 + i * 0.023; depth.gain.value = 0.35; swell.connect(depth).connect(g.gain); v.connect(g).connect(low); v.start(); swell.start(); return v; });
  it.pad = (steps, level = 0.032) => { voices.forEach((v, i) => v.frequency.setTargetAtTime(tone(steps[i]) / 2, ctx.currentTime, 0.9)); bed.gain.setTargetAtTime(level, ctx.currentTime, 1.2); };
  it.pad([0, 3, 7]);
  return it;
};
