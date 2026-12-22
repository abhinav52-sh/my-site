// Text encodings and number bases. Every decoder returns { value } or
// { error } with a sentence that says what is wrong and where.

const enc = new TextEncoder();
const strictUtf8 = () => new TextDecoder('utf-8', { fatal: true });

export const bytesToBinaryString = (bytes) => {
  let out = '';
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return out;
};

export const bytesToBase64 = (bytes) => btoa(bytesToBinaryString(bytes));
export const bytesToBase64Url = (bytes) => bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const bytesToHex = (bytes, sep = '') => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(sep);

const decodeUtf8 = (bytes) => {
  try { return { value: strictUtf8().decode(bytes) }; } catch {
    return { error: 'The decoded bytes are not valid UTF-8 text.', bytes };
  }
};

// Standard or URL-safe Base64 to bytes. Padding is optional.
export const base64ToBytes = (text, { url = false } = {}) => {
  const s = String(text).replace(/\s+/g, '');
  const bad = url ? /[^A-Za-z0-9\-_=]/ : /[^A-Za-z0-9+/=]/;
  const m = s.match(bad);
  if (m) {
    const hint = url && /[+/]/.test(m[0]) ? ' (that is standard Base64; Base64URL uses - and _)'
      : !url && /[-_]/.test(m[0]) ? ' (that is Base64URL; standard Base64 uses + and /)' : '';
    return { error: `"${m[0]}" at position ${m.index + 1} is not a ${url ? 'Base64URL' : 'Base64'} character${hint}.` };
  }
  const firstPad = s.indexOf('=');
  if (firstPad >= 0 && /[^=]/.test(s.slice(firstPad))) return { error: `Padding "=" appears at position ${firstPad + 1}, before the end.` };
  const body = s.replace(/=+$/, '');
  if (body.length % 4 === 1) return { error: `${body.length} characters cannot be Base64: one character too many or too few.` };
  if (firstPad >= 0 && s.length % 4 !== 0) return { error: 'The padding is wrong: a padded value must be a multiple of four characters long.' };
  const std = (url ? body.replace(/-/g, '+').replace(/_/g, '/') : body);
  const padded = std + '='.repeat((4 - (std.length % 4)) % 4);
  try {
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return { value: bytes };
  } catch {
    return { error: 'This is not valid Base64.' };
  }
};

export const textToBase64 = (text, url = false) => (url ? bytesToBase64Url : bytesToBase64)(enc.encode(text));

export const base64ToText = (text, url = false) => {
  const r = base64ToBytes(text, { url });
  return r.error ? r : decodeUtf8(r.value);
};

export const urlEncode = (text) => encodeURIComponent(text);

export const urlDecode = (text) => {
  const s = String(text);
  const bad = s.match(/%(?![0-9a-fA-F]{2})/);
  if (bad) return { error: `"%" at position ${bad.index + 1} is not followed by two hex digits.` };
  try { return { value: decodeURIComponent(s) }; } catch {
    return { error: 'The percent-encoded bytes are not valid UTF-8.' };
  }
};

export const textToHex = (text) => bytesToHex(enc.encode(text), ' ');

export const hexToBytes = (text) => {
  const s = String(text).replace(/0x/gi, '').replace(/[\s:,-]+/g, '');
  const m = s.match(/[^0-9a-fA-F]/);
  if (m) return { error: `"${m[0]}" at position ${m.index + 1} is not a hex digit.` };
  if (s.length % 2) return { error: `${s.length} hex digits is an odd count; each byte needs two.` };
  const bytes = new Uint8Array(s.length / 2);
  for (let i = 0; i < bytes.length; i += 1) bytes[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return { value: bytes };
};

export const hexToText = (text) => {
  const r = hexToBytes(text);
  return r.error ? r : decodeUtf8(r.value);
};

// ── number bases (BigInt, any size, optional minus sign) ───────────────

export const BASES = [
  { key: 'dec', radix: 10, name: 'Decimal', prefix: '', digits: '0-9' },
  { key: 'hex', radix: 16, name: 'Hex', prefix: '0x', digits: '0-9, a-f' },
  { key: 'bin', radix: 2, name: 'Binary', prefix: '0b', digits: '0 and 1' },
  { key: 'oct', radix: 8, name: 'Octal', prefix: '0o', digits: '0-7' },
];

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';

export const parseBigInt = (text, radix) => {
  let s = String(text).trim().toLowerCase().replace(/[\s_]/g, '');
  if (!s) return { value: null };
  let neg = false;
  if (s[0] === '-') { neg = true; s = s.slice(1); }
  const pre = { 16: '0x', 2: '0b', 8: '0o' }[radix];
  if (pre && s.startsWith(pre)) s = s.slice(2);
  if (!s) return { error: 'There are no digits after the sign or prefix.' };
  let v = 0n;
  const R = BigInt(radix);
  for (let i = 0; i < s.length; i += 1) {
    const d = DIGITS.indexOf(s[i]);
    if (d < 0 || d >= radix) {
      const base = BASES.find(b => b.radix === radix);
      return { error: `"${s[i]}" is not a ${base ? base.name.toLowerCase() : `base ${radix}`} digit (allowed: ${base ? base.digits : radix}).` };
    }
    v = v * R + BigInt(d);
  }
  return { value: neg ? -v : v };
};

export const formatBigInt = (v, radix) => (v < 0n ? `-${(-v).toString(radix)}` : v.toString(radix));
