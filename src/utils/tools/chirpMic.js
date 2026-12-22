import workletUrl from './chirpWorklet.js?url&no-inline';
import { getListenState, stopListening } from './listenStore';

// Microphone capture for the chirp modem: one stream, one AudioContext, and
// an AudioWorklet that hands raw samples to the page. Nothing is played
// back, recorded or sent anywhere. Stateful, like listen.js.

export const micSupported = () => typeof window !== 'undefined'
  && window.isSecureContext !== false
  && !!navigator.mediaDevices?.getUserMedia
  && !!(window.AudioContext || window.webkitAudioContext);

// Call from a click: the AudioContext is created before the first await.
// Resolves to { sampleRate, processing, tookOverListen, stop() }, or throws
// the getUserMedia error. `onSamples` gets Float32Array chunks; `onEnded`
// fires if the device goes away.
export const openMic = async ({ onSamples, onEnded }) => {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  ctx.resume().catch(() => {});

  // One tool on the microphone at a time: Listen gives way.
  const listen = getListenState().status;
  const tookOverListen = listen === 'on' || listen === 'starting';
  if (tookOverListen) stopListening('stopped');

  let stream = null;
  let source = null;
  let node = null;
  let sink = null;
  let stopped = false;

  const stop = () => {
    if (stopped) return Promise.resolve();
    stopped = true;
    stream?.getTracks().forEach(t => { t.onended = null; t.stop(); });
    if (node) {
      if (node.port) node.port.onmessage = null;
      else node.onaudioprocess = null;
    }
    for (const n of [source, node, sink]) {
      try { n?.disconnect(); } catch { /* already disconnected */ }
    }
    return ctx.state !== 'closed' ? ctx.close().catch(() => {}) : Promise.resolve();
  };

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
      video: false,
    });
    if (stopped) { stream.getTracks().forEach(t => t.stop()); return null; }
    source = ctx.createMediaStreamSource(stream);
    // A silent path to the output keeps the graph pulling audio.
    sink = ctx.createGain();
    sink.gain.value = 0;
    sink.connect(ctx.destination);

    let worklet = false;
    if (ctx.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
      try {
        await ctx.audioWorklet.addModule(workletUrl);
        if (!stopped) {
          node = new AudioWorkletNode(ctx, 'chirp-tap', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 });
          node.port.onmessage = (e) => { if (!stopped) onSamples(e.data); };
          worklet = true;
        }
      } catch { node = null; }
    }
    if (stopped) { stream.getTracks().forEach(t => t.stop()); return null; }
    if (!node) {
      // Older browsers: the deprecated ScriptProcessor still delivers every sample.
      node = ctx.createScriptProcessor(2048, 1, 1);
      node.onaudioprocess = (e) => { if (!stopped) onSamples(new Float32Array(e.inputBuffer.getChannelData(0))); };
    }
    source.connect(node);
    node.connect(sink);

    const track = stream.getAudioTracks()[0];
    if (track) track.onended = () => { stop(); onEnded?.(); };
    const settings = track?.getSettings?.() || {};
    return {
      sampleRate: ctx.sampleRate,
      worklet,
      tookOverListen,
      // True when the browser kept a voice filter on although it was asked not to.
      processing: settings.echoCancellation === true || settings.noiseSuppression === true || settings.autoGainControl === true,
      stop,
    };
  } catch (e) {
    await stop();
    throw e;
  }
};
