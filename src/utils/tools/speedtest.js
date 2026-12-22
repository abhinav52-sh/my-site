// Network measurement against this site's own origin. The files are made by
// scripts/speedtest-payload.js; nothing here talks to a third party.

export const PING_URL = '/speedtest/ping.txt';
export const PAYLOAD_URL = '/speedtest/payload.bin';
export const PAYLOAD_BYTES = 3 * 1024 * 1024;
export const LATENCY_SAMPLES = 8;
export const DOWNLOAD_BUDGET_MS = 8000;
export const DOWNLOAD_MAX_BYTES = 25e6;
export const DOWNLOAD_STREAMS = 4;

let counter = 0;
export const bust = (url) => `${url}?cb=${Date.now().toString(36)}${(counter += 1).toString(36)}`;

export class SpeedTestError extends Error {}

const checkResponse = (res, kind) => {
  if (!res.ok) throw new SpeedTestError(`The server answered ${res.status} for the ${kind} file.`);
  const type = res.headers.get('content-type') || '';
  if (/text\/html/i.test(type)) throw new SpeedTestError(`The ${kind} file is missing on this server (it returned a web page instead), so there is nothing honest to measure.`);
};

// Child controller that aborts with the parent or after `ms`.
const linked = (parent, ms) => {
  const c = new AbortController();
  const onAbort = () => c.abort();
  parent?.addEventListener('abort', onAbort, { once: true });
  const timer = ms ? setTimeout(() => c.abort(), ms) : 0;
  return { signal: c.signal, abort: () => c.abort(), done: () => { clearTimeout(timer); parent?.removeEventListener('abort', onAbort); } };
};

// One round trip for the tiny file. Resolves to ms, or NaN on timeout/error.
// Throws SpeedTestError if the server is misconfigured; rethrows user aborts.
export const pingOnce = async ({ signal, timeoutMs = 3000 } = {}) => {
  const l = linked(signal, timeoutMs);
  const t0 = performance.now();
  try {
    const res = await fetch(bust(PING_URL), { cache: 'no-store', signal: l.signal });
    checkResponse(res, 'latency');
    await res.arrayBuffer();
    return performance.now() - t0;
  } catch (e) {
    if (e instanceof SpeedTestError) throw e;
    if (signal?.aborted) throw e;
    return NaN;
  } finally {
    l.done();
  }
};

// Parallel streamed downloads of the payload until the time or byte budget
// runs out. events[] gets { t, bytes } per chunk, t in ms since the start.
export const runDownload = async ({ signal, events, onStart }) => {
  const stopper = linked(signal, 0);
  const t0 = performance.now();
  onStart?.(t0);
  let total = 0;
  let stoppedAt = null;
  const stop = () => {
    if (stoppedAt === null) stoppedAt = performance.now() - t0;
    stopper.abort();
  };
  const budgetTimer = setTimeout(stop, DOWNLOAD_BUDGET_MS);
  let failure = null;

  const stream = async () => {
    while (!stopper.signal.aborted) {
      const res = await fetch(bust(PAYLOAD_URL), { cache: 'no-store', signal: stopper.signal });
      checkResponse(res, 'test');
      const length = Number(res.headers.get('content-length'));
      if (length && !res.headers.get('content-encoding') && length !== PAYLOAD_BYTES) throw new SpeedTestError(`The test file is ${length} bytes, not the expected ${PAYLOAD_BYTES}, so a cache or proxy may be changing it.`);
      if (!res.body?.getReader) throw new SpeedTestError('This browser cannot stream a download, so the transfer cannot be timed.');
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const t = performance.now() - t0;
        events.push({ t, bytes: value.byteLength });
        total += value.byteLength;
        if (total >= DOWNLOAD_MAX_BYTES) { stop(); break; }
      }
    }
  };

  const runs = Array.from({ length: DOWNLOAD_STREAMS }, () => stream().catch(e => {
    if (stopper.signal.aborted && !(e instanceof SpeedTestError)) return;
    failure = failure || e;
    stop();
  }));
  await Promise.all(runs);
  clearTimeout(budgetTimer);
  stopper.done();
  if (signal?.aborted) throw new DOMException('Stopped', 'AbortError');
  if (failure) throw failure;
  return { end: stoppedAt ?? performance.now() - t0, total };
};

export const readConnection = () => {
  const c = navigator.connection;
  if (!c) return null;
  return { effectiveType: c.effectiveType, downlink: c.downlink, rtt: c.rtt, saveData: c.saveData, type: c.type };
};
