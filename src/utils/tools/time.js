// Epoch conversion and random tokens.

// Numbers below 1e11 are read as seconds (that is year 5138), above as ms.
export const parseEpoch = (text) => {
  const s = String(text).trim().replace(/[_\s,]/g, '');
  if (!s) return { value: null };
  if (!/^-?\d+(\.\d+)?$/.test(s)) return { error: 'An epoch value is a plain number of seconds or milliseconds.' };
  const n = Number(s);
  const unit = Math.abs(n) < 1e11 ? 's' : 'ms';
  const ms = unit === 's' ? n * 1000 : n;
  if (Math.abs(ms) > 8.64e15) return { error: 'That is outside the range a JavaScript date can hold (about 275,000 years either side of 1970).' };
  return { value: ms, unit };
};

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(\.\d{1,3})?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i;

// ISO 8601 date or date-time. Without an offset it is read as local time.
export const parseDateTime = (text) => {
  const s = String(text).trim();
  if (!s) return { value: null };
  const m = s.match(ISO_RE);
  if (!m) return { error: 'Use ISO 8601, like 2026-11-12 14:30 or 2026-11-12T03:30:00Z.' };
  const [, y, mo, d, h = '00', mi = '00', sec = '00', frac = '', zone] = m;
  if (+mo < 1 || +mo > 12) return { error: `Month ${mo} does not exist.` };
  if (+h > 23 || +mi > 59 || +sec > 59) return { error: 'The time is out of range.' };
  const days = new Date(Date.UTC(+y, +mo, 0)).getUTCDate();
  if (+d < 1 || +d > days) return { error: `${y}-${mo} has ${days} days.` };
  const ms = Math.round(Number(frac || 0) * 1000);
  if (zone) {
    const iso = `${y}-${mo}-${d}T${h}:${mi}:${sec}${frac}${zone.toUpperCase() === 'Z' ? 'Z' : zone.replace(/^([+-]\d{2})(\d{2})$/, '$1:$2')}`;
    return { value: Date.parse(iso), local: false };
  }
  return { value: new Date(+y, +mo - 1, +d, +h, +mi, +sec, ms).getTime(), local: true };
};

export const utcOffset = (date) => {
  const off = -date.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const a = Math.abs(off);
  return `UTC${sign}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
};

export const localIso = (date) => {
  const p = (n, w = 2) => String(n).padStart(w, '0');
  const off = utcOffset(date).slice(3);
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}${off}`;
};

// ── random tokens ──────────────────────────────────────────────────────

export const CHARSETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!#$%&()*+,-./:;<=>?@[]^_{|}~',
};
export const LOOKALIKES = 'Il1O0o';

export const buildAlphabet = (sets, { noLookalikes = false } = {}) => {
  let chars = Object.keys(CHARSETS).filter(k => sets[k]).map(k => CHARSETS[k]).join('');
  if (noLookalikes) chars = [...chars].filter(c => !LOOKALIKES.includes(c)).join('');
  return chars;
};

// Uniform index in [0, n) by rejection sampling (no modulo bias).
// randomU32(count) must return a Uint32Array of that many random words.
export const randomString = (alphabet, length, randomU32) => {
  const n = alphabet.length;
  if (!n || length < 1) return '';
  const limit = Math.floor(0x100000000 / n) * n;
  let out = '';
  while (out.length < length) {
    const words = randomU32(Math.max(8, length - out.length + 4));
    for (let i = 0; i < words.length && out.length < length; i += 1) {
      if (words[i] < limit) out += alphabet[words[i] % n];
    }
  }
  return out;
};

export const entropyBits = (alphabetSize, length) => (alphabetSize > 1 ? length * Math.log2(alphabetSize) : 0);

export const strengthWord = (bits) => {
  if (bits < 40) return 'weak';
  if (bits < 64) return 'fair';
  if (bits < 100) return 'strong';
  return 'very strong';
};
