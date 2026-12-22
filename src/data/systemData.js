// Runtime observations only. No simulated hardware or process data.
export const formatUptime = (milliseconds) => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours}h ${minutes}m ${seconds % 60}s` : `${minutes}m ${seconds % 60}s`;
};

// ── System app tools ─────────────────────────────────────────────────
// Keys are used in deep links (openApp('skills', { initialTool })) and in
// localStorage; rename a label freely, never a key.
export const SYSTEM_TOOL_GROUPS = [
  { key: 'device', name: 'This device' },
  { key: 'network', name: 'Network' },
  { key: 'compute', name: 'Encode and convert' },
];

export const SYSTEM_TOOLS = [
  { key: 'overview', group: 'device', name: 'Overview' },
  { key: 'display', group: 'device', name: 'Display' },
  { key: 'storage', group: 'device', name: 'Storage' },
  { key: 'battery', group: 'device', name: 'Battery' },
  { key: 'listen', group: 'device', name: 'See sound' },
  { key: 'speed', group: 'network', name: 'Speed test' },
  { key: 'latency', group: 'network', name: 'Latency' },
  { key: 'subnet', group: 'network', name: 'Subnet' },
  { key: 'capture', group: 'network', name: 'Capture' },
  { key: 'lora', group: 'compute', name: 'LoRa airtime' },
  { key: 'chirp', group: 'compute', name: 'Text to sound' },
  { key: 'hash', group: 'compute', name: 'Hash' },
  { key: 'jwt', group: 'compute', name: 'JWT' },
  { key: 'encode', group: 'compute', name: 'Encode' },
  { key: 'time', group: 'compute', name: 'Time' },
];

export const TOOL_ALIAS = { speedtest: 'speed', ping: 'latency', ip: 'subnet', cidr: 'subnet', airtime: 'lora', base64: 'encode', epoch: 'time', uuid: 'time', password: 'time', mic: 'listen', microphone: 'listen', spectrum: 'listen', waterfall: 'listen', requests: 'capture', resources: 'capture', har: 'capture', modem: 'chirp', send: 'chirp' };

export const resolveSystemTool = (key) => {
  if (typeof key !== 'string') return null;
  const k = key.toLowerCase();
  if (SYSTEM_TOOLS.some(t => t.key === k)) return k;
  return TOOL_ALIAS[k] || null;
};

const TOOL_STORAGE_KEY = 'systemTool';
export const readSavedTool = () => {
  try { return resolveSystemTool(localStorage.getItem(TOOL_STORAGE_KEY)) || 'overview'; } catch { return 'overview'; }
};
export const saveTool = (key) => {
  try { localStorage.setItem(TOOL_STORAGE_KEY, key); } catch { /* remembered for this session only */ }
};
