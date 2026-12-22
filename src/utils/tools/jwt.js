// JSON Web Token decoding (RFC 7519 / RFC 7515 compact form). Decoding only;
// verification of HMAC tokens lives in verifyHmac and runs in SubtleCrypto.
import { base64ToBytes } from './encode.js';

const SEGMENTS = ['header', 'payload', 'signature'];

const decodeSegment = (seg, index) => {
  const name = SEGMENTS[index];
  if (seg === '') return { error: `The ${name} segment is empty.` };
  if (/=/.test(seg)) return { error: `The ${name} segment contains "=" padding, which a JWT never uses (RFC 7515 strips it).` };
  const bad = seg.match(/[^A-Za-z0-9_-]/);
  if (bad) return { error: `The ${name} segment has "${bad[0]}" at position ${bad.index + 1}, which is not a Base64URL character.` };
  if (seg.length % 4 === 1) return { error: `The ${name} segment is ${seg.length} characters long, which no Base64URL value can be.` };
  const r = base64ToBytes(seg, { url: true });
  if (r.error) return { error: `The ${name} segment: ${r.error}` };
  return { bytes: r.value };
};

const parseJson = (bytes, name) => {
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch {
    return { error: `The ${name} decodes to bytes that are not UTF-8 text.` };
  }
  try {
    const value = JSON.parse(text);
    if (name === 'header' && (value === null || typeof value !== 'object' || Array.isArray(value))) {
      return { error: 'The header decodes to JSON, but not to an object.' };
    }
    return { value, text };
  } catch (e) {
    return { error: `The ${name} is not valid JSON (${e.message}).`, text };
  }
};

export const decodeJwt = (input) => {
  const token = String(input).trim().replace(/^Bearer\s+/i, '');
  if (!token) return { error: null };
  const parts = token.split('.');
  if (parts.length === 5) return { error: 'This has five segments, so it is an encrypted JWE, not a signed JWT. It cannot be read without the key.' };
  if (parts.length !== 3) return { error: `A JWT has three segments separated by dots; this has ${parts.length}.` };
  const h = decodeSegment(parts[0], 0);
  if (h.error) return { error: h.error };
  const header = parseJson(h.bytes, 'header');
  if (header.error) return { error: header.error };
  const p = decodeSegment(parts[1], 1);
  if (p.error) return { error: p.error };
  const payload = parseJson(p.bytes, 'payload');
  let signatureBytes = 0;
  if (parts[2] !== '') {
    const s = decodeSegment(parts[2], 2);
    if (s.error) return { error: s.error };
    signatureBytes = s.bytes.length;
  }
  return {
    header: header.value,
    payload: payload.error ? null : payload.value,
    payloadText: payload.error ? payload.text : null,
    payloadError: payload.error || null,
    alg: typeof header.value.alg === 'string' ? header.value.alg : null,
    signingInput: `${parts[0]}.${parts[1]}`,
    signature: parts[2],
    signatureBytes,
    unsigned: parts[2] === '',
  };
};

export const TIME_CLAIMS = { exp: 'Expires', iat: 'Issued', nbf: 'Not before' };

export const HMAC_HASH = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' };

// Human duration from milliseconds: "3 days 4 h", "12 min 5 s".
export const humanDuration = (ms) => {
  let s = Math.round(Math.abs(ms) / 1000);
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  if (d >= 365) return `${(d / 365.25).toFixed(1)} years`;
  if (d) return `${d} day${d === 1 ? '' : 's'}${h ? ` ${h} h` : ''}`;
  if (h) return `${h} h${m ? ` ${m} min` : ''}`;
  if (m) return `${m} min${s ? ` ${s} s` : ''}`;
  return `${s} s`;
};

export const claimStatus = (claim, seconds, nowMs) => {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return null;
  const diff = seconds * 1000 - nowMs;
  if (claim === 'exp') return diff <= 0 ? { state: 'bad', text: `expired ${humanDuration(diff)} ago` } : { state: 'ok', text: `valid for ${humanDuration(diff)}` };
  if (claim === 'nbf') return diff > 0 ? { state: 'bad', text: `not valid for another ${humanDuration(diff)}` } : { state: 'ok', text: `valid since ${humanDuration(diff)} ago` };
  return { state: 'plain', text: diff > 0 ? `in ${humanDuration(diff)}` : `${humanDuration(diff)} ago` };
};

export const verifyHmac = async (decoded, secret) => {
  const hash = HMAC_HASH[decoded.alg];
  if (!hash) return { error: `Only HS256, HS384 and HS512 can be checked with a shared secret; this token uses ${decoded.alg || 'no algorithm'}.` };
  if (!globalThis.crypto?.subtle) return { error: 'This browser does not expose SubtleCrypto here (it needs a secure https context).' };
  const sig = base64ToBytes(decoded.signature, { url: true });
  if (sig.error) return { error: sig.error };
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash }, false, ['verify']);
  const valid = await crypto.subtle.verify('HMAC', key, sig.value, enc.encode(decoded.signingInput));
  return { valid };
};
