// Pure logic for the Capture tool: turns Resource Timing entries into ledger
// rows. Every number comes from the browser's own PerformanceEntry objects.

const EXT_KIND = [
  [/\.(m?js|jsx|ts|tsx)$/i, 'Script'],
  [/\.css$/i, 'Style'],
  [/\.(woff2?|ttf|otf|eot)$/i, 'Font'],
  [/\.(png|jpe?g|gif|webp|avif|svg|ico)$/i, 'Image'],
  [/\.(webmanifest|json)$/i, 'Data'],
  [/\.(bin|wasm)$/i, 'Binary'],
  [/\.pdf$/i, 'Document'],
  [/\.(mp3|wav|ogg|mp4|webm)$/i, 'Media'],
];

const INITIATOR_KIND = {
  navigation: 'Page',
  script: 'Script',
  link: 'Style',
  css: 'Style',
  img: 'Image',
  image: 'Image',
  fetch: 'Fetch',
  xmlhttprequest: 'Fetch',
  beacon: 'Beacon',
  video: 'Media',
  audio: 'Media',
  iframe: 'Frame',
};

export const kindOf = (pathname, initiatorType) => {
  if (initiatorType === 'navigation') return 'Page';
  const hit = EXT_KIND.find(([re]) => re.test(pathname));
  if (hit) return hit[1];
  return INITIATOR_KIND[initiatorType] || 'Other';
};

const safeUrl = (name, origin) => {
  try { return new URL(name, origin); } catch { return null; }
};

// source:
//   'network'  bytes crossed the network (transferSize > 0)
//   'cache'    answered from the HTTP cache (transferSize 0, body present)
//   'worker'   a service worker handled the request (workerStart > 0)
//   'revalidated' only headers came back, no body (status 304, or a same-origin
//              transfer with zero body sizes). Usually the server confirming a
//              cached copy, but the browser does not say so, so the UI states
//              only what was measured.
//   'hidden'   cross-origin without Timing-Allow-Origin: the browser reports 0 for every size
//   'empty'    same-origin, no body and nothing transferred (a 204, a failure, an aborted fetch)
export const sourceOf = (e, sameOrigin) => {
  const t = e.transferSize || 0;
  const d = e.decodedBodySize || 0;
  const enc = e.encodedBodySize || 0;
  if (!sameOrigin && t === 0 && d === 0 && enc === 0) return 'hidden';
  if (e.workerStart > 0) return 'worker';
  if (e.deliveryType === 'cache' || (t === 0 && d > 0)) return 'cache';
  if (t === 0 && d === 0) return 'empty';
  if (e.responseStatus === 304 || (sameOrigin && d === 0 && enc === 0) || (enc > 0 && t < enc)) return 'revalidated';
  return 'network';
};

export const toRow = (e, origin) => {
  const url = safeUrl(e.name, origin);
  const sameOrigin = !!url && url.origin === origin;
  const pathname = url ? url.pathname : e.name;
  const path = !url ? e.name : sameOrigin ? `${url.pathname}${url.search}` : `${url.host}${url.pathname}`;
  const start = e.entryType === 'navigation' ? 0 : e.startTime;
  const end = Math.max(start, e.responseEnd || start + e.duration);
  return {
    id: `${e.entryType}|${e.name}|${e.startTime}`,
    url: e.name,
    path,
    sameOrigin,
    kind: kindOf(pathname, e.entryType === 'navigation' ? 'navigation' : e.initiatorType),
    source: sourceOf(e, sameOrigin),
    transfer: e.transferSize || 0,
    decoded: e.decodedBodySize || 0,
    start,
    end,
    duration: end - start,
    protocol: e.nextHopProtocol || '',
    status: typeof e.responseStatus === 'number' && e.responseStatus > 0 ? e.responseStatus : null,
  };
};

export const buildRows = (navigation, resources, origin) => {
  const rows = [];
  if (navigation) rows.push(toRow(navigation, origin));
  for (const e of resources) rows.push(toRow(e, origin));
  return rows.sort((a, b) => a.start - b.start);
};

export const totals = (rows) => {
  const t = { count: rows.length, transfer: 0, decoded: 0, network: 0, cache: 0, revalidated: 0, worker: 0, hidden: 0, empty: 0, end: 0 };
  for (const r of rows) {
    t.transfer += r.transfer;
    t.decoded += r.decoded;
    t[r.source] += 1;
    if (r.end > t.end) t.end = r.end;
  }
  return t;
};

// Navigation milestones (ms since the page started loading), when reached.
export const milestones = (navigation) => {
  if (!navigation) return [];
  const out = [];
  if (navigation.domContentLoadedEventEnd > 0) out.push({ key: 'dcl', label: 'DOM ready', at: navigation.domContentLoadedEventEnd });
  if (navigation.loadEventEnd > 0) out.push({ key: 'load', label: 'Load', at: navigation.loadEventEnd });
  return out;
};

export const SOURCE_LABEL = {
  network: 'Network',
  cache: 'Cache',
  revalidated: 'Headers only, no body',
  worker: 'Service worker',
  hidden: 'Hidden by the browser',
  empty: 'No body',
};
