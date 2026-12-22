// A very small federated learning run, computed for real: two clients whose
// data disagree, one small network, trained by plain gradient descent.
//   'all'   every weight is averaged each round (FedAvg)
//   'base'  the shared layers are averaged, the final layer stays local (FedPer)
const H1 = 14, H2 = 8;
const BASE = 3 * H1 + (H1 + 1) * H2, SIZE = BASE + H2 + 1;

export const random = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// What counts as a threat for each client. The same spot can mean either.
const RULE = [
  (x, y) => x * x + y * y < 0.42,
  (x, y) => y > 0.45 * Math.sin(3 * x),
];
export const sample = (client, n, rnd) => {
  const out = [];
  while (out.length < n) {
    const x = rnd() * 2 - 1, y = rnd() * 2 - 1;
    const edge = client ? Math.abs(y - 0.45 * Math.sin(3 * x)) : Math.abs(Math.hypot(x, y) - 0.648);
    if (edge > 0.05) out.push([x, y, RULE[client](x, y) ? 1 : 0]);
  }
  return out;
};

const a = new Float64Array(H1), b = new Float64Array(H2);
export const predict = (w, x, y) => {
  let k = 0;
  for (let i = 0; i < H1; i++, k += 3) a[i] = Math.tanh(w[k] * x + w[k + 1] * y + w[k + 2]);
  for (let j = 0; j < H2; j++) { let s = 0; for (let i = 0; i < H1; i++) s += w[k++] * a[i]; b[j] = Math.tanh(s + w[k++]); }
  let s = 0; for (let j = 0; j < H2; j++) s += w[k++] * b[j];
  return 1 / (1 + Math.exp(-(s + w[k])));
};

const g = new Float64Array(SIZE), db = new Float64Array(H2);
const learn = (w, m, v, state, batch, rate) => {
  g.fill(0);
  for (const [x, y, t] of batch) {
    const e = (predict(w, x, y) - t) / batch.length;
    let k = BASE;
    for (let j = 0; j < H2; j++) { g[k] += e * b[j]; db[j] = e * w[k++] * (1 - b[j] * b[j]); }
    g[k] += e;
    k = 3 * H1;
    for (let j = 0; j < H2; j++, k += H1 + 1) {
      for (let i = 0; i < H1; i++) g[k + i] += db[j] * a[i];
      g[k + H1] += db[j];
    }
    for (let i = 0; i < H1; i++) {
      let d = 0; for (let j = 0; j < H2; j++) d += db[j] * w[3 * H1 + j * (H1 + 1) + i];
      d *= 1 - a[i] * a[i];
      g[3 * i] += d * x; g[3 * i + 1] += d * y; g[3 * i + 2] += d;
    }
  }
  state.t++;
  const c1 = 1 - 0.9 ** state.t, c2 = 1 - 0.999 ** state.t;
  for (let i = 0; i < SIZE; i++) {
    m[i] = 0.9 * m[i] + 0.1 * g[i]; v[i] = 0.999 * v[i] + 0.001 * g[i] * g[i];
    w[i] -= rate * (m[i] / c1) / (Math.sqrt(v[i] / c2) + 1e-8);
  }
};

export const accuracy = (w, set) => set.reduce((n, [x, y, t]) => n + ((predict(w, x, y) > 0.5) === !!t), 0) / set.length;

export const federation = (share, seed = 7) => {
  const rnd = random(seed);
  const start = Float64Array.from({ length: SIZE }, () => (rnd() * 2 - 1) * 0.9);
  const clients = [0, 1].map((c) => ({
    w: start.slice(), m: new Float64Array(SIZE), v: new Float64Array(SIZE), state: { t: 0 },
    train: sample(c, 260, rnd), test: sample(c, 400, rnd),
  }));
  return {
    clients,
    round(steps = 20) {
      for (const c of clients) for (let s = 0; s < steps; s++) {
        const batch = Array.from({ length: 40 }, () => c.train[(rnd() * c.train.length) | 0]);
        learn(c.w, c.m, c.v, c.state, batch, 0.012);
      }
      const end = share === 'all' ? SIZE : BASE, [p, q] = clients;
      for (let i = 0; i < end; i++) p.w[i] = q.w[i] = (p.w[i] + q.w[i]) / 2;
    },
    scores: () => clients.map((c) => accuracy(c.w, c.test)),
  };
};
