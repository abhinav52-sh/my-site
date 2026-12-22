import { useSyncExternalStore } from 'react';

// The Listen state, small enough to sit in the main bundle (the top bar and
// the wallpaper read it). The microphone code itself is in listen.js, which
// only the lazily loaded Listen tool imports; it registers its stop here.
//
// status: 'off' | 'starting' | 'on' | 'denied' | 'error' | 'unsupported'
// reason: why it is off now ('hidden', 'stopped', 'ended') or an error sentence.

let state = { status: 'off', reason: null, sampleRate: null, wallpaper: true };
const listeners = new Set();
let engineStop = null;

export const getListenState = () => state;

export const setListenState = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach(fn => fn());
};

export const subscribeListen = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const useListen = () => useSyncExternalStore(subscribeListen, getListenState);

export const registerListenStop = (fn) => { engineStop = fn; };

export const stopListening = (reason = 'stopped') => engineStop?.(reason);

export const setWallpaperListen = (on) => setListenState({ wallpaper: on });
