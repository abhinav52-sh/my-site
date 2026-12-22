import { getListenState, registerListenStop, setListenState } from './listenStore';

// The microphone engine behind Listen. One stream, one AudioContext and one
// AnalyserNode, shared by the wallpaper and the Listen tool. Nothing is
// connected to the speakers, nothing is recorded, nothing leaves the page.

export const FFT_SIZE = 2048;
export const MIN_DB = -100;
export const MAX_DB = -25;

let ctx = null;
let stream = null;
let source = null;
let analyser = null;
let token = 0;

export const getAnalyser = () => analyser;

export const micSupported = () => typeof window !== 'undefined'
  && window.isSecureContext !== false
  && !!navigator.mediaDevices?.getUserMedia
  && !!(window.AudioContext || window.webkitAudioContext);

const onHidden = () => {
  if (document.visibilityState === 'hidden') stop('hidden');
};

const teardown = () => {
  document.removeEventListener('visibilitychange', onHidden);
  stream?.getTracks().forEach(t => { t.onended = null; t.stop(); });
  try { source?.disconnect(); } catch { /* already disconnected */ }
  try { analyser?.disconnect(); } catch { /* already disconnected */ }
  const closing = ctx && ctx.state !== 'closed' ? ctx.close().catch(() => {}) : Promise.resolve();
  ctx = null; stream = null; source = null; analyser = null;
  return closing;
};

export function stop(reason = 'stopped') {
  token += 1;                                   // cancels a start still waiting on the prompt
  const was = getListenState().status;
  const closing = teardown();
  if (was === 'on' || was === 'starting') setListenState({ status: 'off', reason });
  return closing;
}

registerListenStop(stop);

// Call from a click: the AudioContext is created before the first await so
// browsers that need a user gesture (Safari, mobile) allow it to run.
export async function start() {
  const { status } = getListenState();
  if (status === 'on' || status === 'starting') return;
  if (!micSupported()) {
    setListenState({ status: 'unsupported', reason: null });
    return;
  }
  const mine = ++token;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  let audio;
  try { audio = new Ctx(); } catch {
    setListenState({ status: 'error', reason: 'This browser would not start audio processing.' });
    return;
  }
  ctx = audio;
  audio.resume().catch(() => {});
  setListenState({ status: 'starting', reason: null });
  document.addEventListener('visibilitychange', onHidden);

  let media;
  try {
    media = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      video: false,
    });
  } catch (e) {
    if (mine !== token) return;
    teardown();
    const name = e?.name;
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      setListenState({ status: 'denied', reason: null });
    } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
      setListenState({ status: 'error', reason: 'No microphone was found on this device.' });
    } else if (name === 'NotReadableError') {
      setListenState({ status: 'error', reason: 'The microphone is in use by another app or could not be opened.' });
    } else {
      setListenState({ status: 'error', reason: 'The microphone could not be opened.' });
    }
    return;
  }
  if (mine !== token) {                         // stopped while the prompt was open
    media.getTracks().forEach(t => t.stop());
    return;
  }
  stream = media;
  source = audio.createMediaStreamSource(media);
  analyser = audio.createAnalyser();
  analyser.fftSize = FFT_SIZE;
  analyser.smoothingTimeConstant = 0.6;
  analyser.minDecibels = MIN_DB;
  analyser.maxDecibels = MAX_DB;
  source.connect(analyser);                     // never to audio.destination: no playback
  media.getAudioTracks().forEach(t => { t.onended = () => stop('ended'); });
  if (document.visibilityState === 'hidden') { stop('hidden'); return; }
  setListenState({ status: 'on', reason: null, sampleRate: audio.sampleRate });
}
