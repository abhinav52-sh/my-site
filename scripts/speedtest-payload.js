// Speed test payload for the System app (src/components/apps/system/SpeedTest.jsx).
//
// Produces two files at build time and serves them from memory in dev:
//   /speedtest/payload.bin  3 MiB of deterministic pseudo-random bytes
//                           (incompressible, so gzip/brotli on a CDN cannot
//                           shrink it and inflate the measured rate)
//   /speedtest/ping.txt     2 bytes, for latency samples
// Nothing is committed to public/, so the repo carries no binary. The bytes
// are the same on every build (fixed xorshift seed), so the file hash is stable.
// Caching: src/site/_headers sends Cache-Control: no-store, and the client adds
// a cache-busting query and fetches with cache: 'no-store' as well.

export const PAYLOAD_PATH = 'speedtest/payload.bin';
export const PING_PATH = 'speedtest/ping.txt';
export const PAYLOAD_BYTES = 3 * 1024 * 1024;

export const makePayload = (size = PAYLOAD_BYTES, seed = 0x5eed1278) => {
  const words = new Uint32Array(size / 4);
  let x = seed >>> 0;
  for (let i = 0; i < words.length; i += 1) {
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5; x >>>= 0;
    words[i] = x;
  }
  return new Uint8Array(words.buffer);
};

const PING = new TextEncoder().encode('ok');

const serve = (getPayload) => (req, res, next) => {
  const path = (req.url || '').split('?')[0];
  const body = path === `/${PAYLOAD_PATH}` ? getPayload() : path === `/${PING_PATH}` ? PING : null;
  if (!body) { next(); return; }
  res.statusCode = 200;
  res.setHeader('Content-Type', path.endsWith('.bin') ? 'application/octet-stream' : 'text/plain; charset=utf-8');
  res.setHeader('Content-Length', String(body.length));
  res.setHeader('Cache-Control', 'no-store');
  res.end(req.method === 'HEAD' ? undefined : body);
};

export const speedtestPayload = () => {
  let cached = null;
  const getPayload = () => (cached ||= makePayload());
  return {
    name: 'speedtest-payload',
    configureServer(server) { server.middlewares.use(serve(getPayload)); },
    configurePreviewServer(server) { server.middlewares.use(serve(getPayload)); },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: PAYLOAD_PATH, source: getPayload() });
      this.emitFile({ type: 'asset', fileName: PING_PATH, source: PING });
    },
  };
};
