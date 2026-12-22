// IPv4 and IPv6 address maths. All IPv4 values are unsigned 32-bit numbers
// (every bitwise result goes through >>> 0); IPv6 values are BigInt.

const fail = (message) => ({ error: message });

// ── IPv4 ───────────────────────────────────────────────────────────────

export const parseIPv4 = (text) => {
  const s = String(text).trim();
  if (!s) return fail('Enter an IPv4 address.');
  const parts = s.split('.');
  if (parts.length !== 4) return fail(`"${s}" has ${parts.length} part${parts.length === 1 ? '' : 's'}; an IPv4 address has four, separated by dots.`);
  let value = 0;
  for (let i = 0; i < 4; i += 1) {
    const p = parts[i];
    if (p === '') return fail(`Octet ${i + 1} is empty.`);
    if (!/^\d+$/.test(p)) return fail(`Octet ${i + 1} ("${p}") is not a decimal number.`);
    if (p.length > 1 && p[0] === '0') return fail(`Octet ${i + 1} ("${p}") has a leading zero, which some tools read as octal.`);
    const n = Number(p);
    if (n > 255) return fail(`Octet ${i + 1} is ${n}; each octet must be 0 to 255.`);
    value = value * 256 + n;
  }
  return { value: value >>> 0 };
};

export const ipv4ToString = (v) => [24, 16, 8, 0].map(sh => (v >>> sh) & 255).join('.');

export const prefixToMask = (prefix) => (prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0);

export const maskToPrefix = (mask) => {
  const m = mask >>> 0;
  const inv = (~m) >>> 0;
  if ((inv & (inv + 1)) !== 0) return null;
  let bits = 0;
  for (let i = 31; i >= 0; i -= 1) if ((m >>> i) & 1) bits += 1;
  return bits;
};

const IPV4_RANGES = [
  ['0.0.0.0', 8, 'This network', 'RFC 791'],
  ['10.0.0.0', 8, 'Private', 'RFC 1918'],
  ['100.64.0.0', 10, 'Carrier-grade NAT', 'RFC 6598'],
  ['127.0.0.0', 8, 'Loopback', 'RFC 1122'],
  ['169.254.0.0', 16, 'Link-local', 'RFC 3927'],
  ['172.16.0.0', 12, 'Private', 'RFC 1918'],
  ['192.0.2.0', 24, 'Documentation', 'RFC 5737'],
  ['192.168.0.0', 16, 'Private', 'RFC 1918'],
  ['198.18.0.0', 15, 'Benchmarking', 'RFC 2544'],
  ['198.51.100.0', 24, 'Documentation', 'RFC 5737'],
  ['203.0.113.0', 24, 'Documentation', 'RFC 5737'],
  ['224.0.0.0', 4, 'Multicast', 'RFC 5771'],
  ['240.0.0.0', 4, 'Reserved', 'RFC 1112'],
  ['255.255.255.255', 32, 'Limited broadcast', 'RFC 919'],
].map(([net, prefix, name, rfc]) => ({ net: parseIPv4(net).value, prefix, name, rfc, cidr: `${net}/${prefix}` }));

export const ipv4Flags = (v) => IPV4_RANGES
  .filter(r => ((v & prefixToMask(r.prefix)) >>> 0) === r.net)
  .map(({ name, rfc, cidr }) => ({ name, rfc, cidr }));

export const ipv4Class = (v) => {
  const first = v >>> 24;
  if (first < 128) return 'A';
  if (first < 192) return 'B';
  if (first < 224) return 'C';
  if (first < 240) return 'D';
  return 'E';
};

// Accepts "a.b.c.d/nn", "a.b.c.d/m.m.m.m", "a.b.c.d m.m.m.m", or a bare address (/32).
export const parseIPv4Cidr = (text) => {
  const s = String(text).trim();
  const m = s.match(/^([^\s/]+)\s*(?:\/\s*|\s+)?(\S+)?$/);
  if (!m) return fail('Use an address with a prefix, like 192.168.10.37/26, or with a mask after a space.');
  const ip = parseIPv4(m[1]);
  if (ip.error) return ip;
  let prefix = 32;
  let assumed = false;
  if (m[2] === undefined) assumed = true;
  else if (/^\d+$/.test(m[2])) {
    prefix = Number(m[2]);
    if (prefix > 32) return fail(`The prefix is /${prefix}; an IPv4 prefix is 0 to 32.`);
  } else {
    const mask = parseIPv4(m[2]);
    if (mask.error) return fail(`The mask is not valid: ${mask.error}`);
    const p = maskToPrefix(mask.value);
    if (p === null) return fail(`${m[2]} is not a valid mask: its one bits must be contiguous from the left.`);
    prefix = p;
  }
  return { ip: ip.value, prefix, assumed };
};

export const ipv4Subnet = (ip, prefix) => {
  const mask = prefixToMask(prefix);
  const wildcard = (~mask) >>> 0;
  const network = (ip & mask) >>> 0;
  const broadcast = (network | wildcard) >>> 0;
  const size = 2 ** (32 - prefix);
  let firstHost; let lastHost; let hosts; let note = null;
  if (prefix === 32) {
    firstHost = network; lastHost = network; hosts = 1;
    note = 'A /32 is a single host route.';
  } else if (prefix === 31) {
    firstHost = network; lastHost = broadcast; hosts = 2;
    note = 'A /31 is a point-to-point link: both addresses are usable hosts and there is no broadcast address (RFC 3021).';
  } else {
    firstHost = network + 1; lastHost = broadcast - 1; hosts = size - 2;
  }
  return {
    ip, prefix, mask, wildcard, network, broadcast: prefix >= 31 ? null : broadcast,
    lastAddress: broadcast, firstHost, lastHost, hosts, size, note,
  };
};

export const ipv4Bits = (v) => {
  const bits = [];
  for (let i = 31; i >= 0; i -= 1) bits.push((v >>> i) & 1);
  return bits;
};

// Split prefix into at least n equal subnets (rounded up to a power of two).
export const ipv4Split = (network, prefix, n, limit = 64) => {
  const want = Math.floor(Number(n));
  if (!(want >= 1)) return fail('Enter how many subnets you need, 1 or more.');
  const bits = Math.ceil(Math.log2(want) - 1e-12);
  const newPrefix = prefix + bits;
  if (newPrefix > 32) return fail(`A /${prefix} cannot be split into ${want} subnets: that would need a /${newPrefix}.`);
  const count = 2 ** bits;
  const step = 2 ** (32 - newPrefix);
  const list = [];
  for (let i = 0; i < Math.min(count, limit); i += 1) {
    const net = (network + i * step) >>> 0;
    const s = ipv4Subnet(net, newPrefix);
    list.push({ network: net, prefix: newPrefix, firstHost: s.firstHost, lastHost: s.lastHost, last: s.lastAddress, hosts: s.hosts });
  }
  return { count, newPrefix, list, hidden: Math.max(0, count - limit), perSubnet: ipv4Subnet(network, newPrefix).hosts };
};

// ── IPv6 ───────────────────────────────────────────────────────────────

const MASK128 = (1n << 128n) - 1n;

export const parseIPv6 = (text) => {
  let s = String(text).trim().toLowerCase();
  if (!s) return fail('Enter an IPv6 address.');
  let zone = null;
  const pct = s.indexOf('%');
  if (pct >= 0) { zone = s.slice(pct + 1); s = s.slice(0, pct); }
  if (s.startsWith('[') && s.endsWith(']')) s = s.slice(1, -1);
  if (!/^[0-9a-f:.]+$/.test(s)) return fail('An IPv6 address may contain only hex digits, colons and (for an embedded IPv4 tail) dots.');
  const doubles = s.split('::').length - 1;
  if (doubles > 1) return fail('"::" may appear only once in an IPv6 address.');
  let tail = [];
  const lastColon = s.lastIndexOf(':');
  if (s.includes('.')) {
    const v4 = parseIPv4(s.slice(lastColon + 1));
    if (v4.error) return fail(`The embedded IPv4 part is not valid: ${v4.error}`);
    tail = [(v4.value >>> 16).toString(16), (v4.value & 0xffff).toString(16)];
    s = s.slice(0, lastColon + 1);
    if (!s.endsWith('::')) s = s.slice(0, -1);
  }
  const splitGroups = (part) => (part === '' ? [] : part.split(':'));
  let groups;
  if (doubles === 1) {
    const [left, right] = s.split('::');
    const l = splitGroups(left);
    const r = [...splitGroups(right), ...tail];
    const missing = 8 - l.length - r.length;
    if (missing < 1) return fail('This address has too many groups to use "::".');
    groups = [...l, ...Array(missing).fill('0'), ...r];
  } else {
    groups = [...splitGroups(s), ...tail];
    if (groups.length !== 8) return fail(`This address has ${groups.length} groups; a full IPv6 address has eight (or uses "::").`);
  }
  let value = 0n;
  for (let i = 0; i < 8; i += 1) {
    const g = groups[i];
    if (!/^[0-9a-f]{1,4}$/.test(g)) return fail(`Group ${i + 1} ("${g}") must be 1 to 4 hex digits.`);
    value = (value << 16n) | BigInt(parseInt(g, 16));
  }
  return { value, zone };
};

export const ipv6Groups = (v) => {
  const out = [];
  for (let i = 7; i >= 0; i -= 1) out.push(Number((v >> BigInt(i * 16)) & 0xffffn));
  return out;
};

export const ipv6Expanded = (v) => ipv6Groups(v).map(g => g.toString(16).padStart(4, '0')).join(':');

// RFC 5952: lowercase, no leading zeros, longest run of 2+ zero groups
// becomes "::" (leftmost on a tie).
export const ipv6Compressed = (v) => {
  const g = ipv6Groups(v);
  let best = -1; let bestLen = 0;
  for (let i = 0; i < 8;) {
    if (g[i] !== 0) { i += 1; continue; }
    let j = i;
    while (j < 8 && g[j] === 0) j += 1;
    if (j - i > bestLen) { best = i; bestLen = j - i; }
    i = j;
  }
  const hex = g.map(x => x.toString(16));
  if (bestLen < 2) return hex.join(':');
  return `${hex.slice(0, best).join(':')}::${hex.slice(best + bestLen).join(':')}`;
};

const v6 = (text) => parseIPv6(text).value;
const IPV6_RANGES = [
  [v6('::'), 128, 'Unspecified', 'RFC 4291'],
  [v6('::1'), 128, 'Loopback', 'RFC 4291'],
  [v6('::ffff:0:0'), 96, 'IPv4-mapped', 'RFC 4291'],
  [v6('64:ff9b::'), 96, 'IPv4/IPv6 translation', 'RFC 6052'],
  [v6('100::'), 64, 'Discard-only', 'RFC 6666'],
  [v6('2001:db8::'), 32, 'Documentation', 'RFC 3849'],
  [v6('2002::'), 16, '6to4', 'RFC 3056'],
  [v6('2000::'), 3, 'Global unicast', 'RFC 4291'],
  [v6('fc00::'), 7, 'Unique local (ULA)', 'RFC 4193'],
  [v6('fe80::'), 10, 'Link-local', 'RFC 4291'],
  [v6('ff00::'), 8, 'Multicast', 'RFC 4291'],
];

export const ipv6PrefixMask = (prefix) => (prefix === 0 ? 0n : (MASK128 << BigInt(128 - prefix)) & MASK128);

export const ipv6Types = (v) => IPV6_RANGES
  .filter(([net, p]) => (v & ipv6PrefixMask(p)) === net)
  .map(([, , name, rfc]) => ({ name, rfc }));

export const parseIPv6Cidr = (text) => {
  const s = String(text).trim();
  const slash = s.lastIndexOf('/');
  const addr = slash >= 0 ? s.slice(0, slash) : s;
  const ip = parseIPv6(addr);
  if (ip.error) return ip;
  let prefix = 128;
  if (slash >= 0) {
    const p = s.slice(slash + 1).trim();
    if (!/^\d+$/.test(p)) return fail(`The prefix "/${p}" must be a whole number.`);
    prefix = Number(p);
    if (prefix > 128) return fail(`The prefix is /${prefix}; an IPv6 prefix is 0 to 128.`);
  }
  return { ip: ip.value, prefix, zone: ip.zone, assumed: slash < 0 };
};

export const ipv6Subnet = (ip, prefix) => {
  const mask = ipv6PrefixMask(prefix);
  const network = ip & mask;
  const last = network | (~mask & MASK128);
  return { network, last, size: 1n << BigInt(128 - prefix) };
};

export const looksLikeIPv6 = (text) => String(text).includes(':');
