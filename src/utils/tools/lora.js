// LoRa time on air for the Semtech SX127x family (SX1276/77/78/79).
// Formula from the SX1276/77/78/79 datasheet, section "Time on air":
//   Ts        = 2^SF / BW
//   Tpreamble = (nPreamble + 4.25) * Ts
//   nPayload  = 8 + max(ceil((8PL - 4SF + 28 + 16CRC - 20IH) / (4(SF - 2DE))) * (CR + 4), 0)
//   ToA       = Tpreamble + nPayload * Ts
// CR is 1..4 for coding rates 4/5..4/8. IH is 1 for implicit header.
// DE (low data rate optimisation) is mandated when Ts exceeds 16 ms.

// The SX127x bandwidth register values. The labels are rounded; the real
// bandwidths are fractions of 125 kHz (and 500 kHz), so compute with those.
export const LORA_BANDWIDTHS = [
  { label: '7.8', hz: 125000 / 16 },
  { label: '10.4', hz: 125000 / 12 },
  { label: '15.6', hz: 125000 / 8 },
  { label: '20.8', hz: 125000 / 6 },
  { label: '31.25', hz: 125000 / 4 },
  { label: '41.7', hz: 125000 / 3 },
  { label: '62.5', hz: 62500 },
  { label: '125', hz: 125000 },
  { label: '250', hz: 250000 },
  { label: '500', hz: 500000 },
];

export const LORA_CODING_RATES = [1, 2, 3, 4]; // 4/5 .. 4/8

export const DUTY_CYCLES = [
  { key: '1', value: 0.01, label: '1%' },
  { key: '0.1', value: 0.001, label: '0.1%' },
  { key: '10', value: 0.1, label: '10%' },
  { key: 'none', value: null, label: 'None' },
];

const clampInt = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v))));

// Returns every intermediate value, in seconds unless the name says ms.
export const loraAirtime = ({
  sf = 7, bwHz = 125000, cr = 1, payload = 13, preamble = 8,
  implicitHeader = false, crc = true, ldro = 'auto',
}) => {
  const SF = clampInt(sf, 6, 12);
  const CR = clampInt(cr, 1, 4);
  const PL = clampInt(payload, 0, 255);
  const nPre = clampInt(preamble, 6, 65535);
  const IH = implicitHeader ? 1 : 0;
  const CRC = crc ? 1 : 0;
  const Ts = 2 ** SF / bwHz;
  const deAuto = Ts > 0.016;
  const DE = ldro === 'on' ? 1 : ldro === 'off' ? 0 : (deAuto ? 1 : 0);
  const tPreamble = (nPre + 4.25) * Ts;
  const numerator = 8 * PL - 4 * SF + 28 + 16 * CRC - 20 * IH;
  const denominator = 4 * (SF - 2 * DE);
  const payloadSymbols = 8 + Math.max(Math.ceil(numerator / denominator) * (CR + 4), 0);
  const tPayload = payloadSymbols * Ts;
  const toa = tPreamble + tPayload;
  const equivalentBitRate = SF * (bwHz / 2 ** SF) * (4 / (4 + CR));
  const payloadBitRate = toa > 0 ? (8 * PL) / toa : 0;
  return {
    SF, CR, PL, nPre, IH, CRC, DE, deAuto, Ts, tPreamble, payloadSymbols, tPayload, toa,
    equivalentBitRate, payloadBitRate,
    sf6NeedsImplicit: SF === 6 && !IH,
    ldroMismatch: ldro !== 'auto' && DE !== (deAuto ? 1 : 0),
  };
};

// Minimum silence after a packet, and the packet ceiling for one hour,
// under a duty-cycle limit (fraction, e.g. 0.01 for 1%).
export const dutyCycleLimits = (toaSeconds, duty) => {
  if (!duty || !(toaSeconds > 0)) return { offTime: 0, perHour: toaSeconds > 0 ? Math.floor(3600 / toaSeconds) : 0 };
  return {
    offTime: toaSeconds * (1 / duty - 1),
    perHour: Math.floor((3600 * duty) / toaSeconds + 1e-9),
  };
};

// Deterministic pseudo-random symbol values for the schematic drawing only.
export const schematicSymbols = (count, sf, seed = 7) => {
  let x = (seed * 2654435761) >>> 0 || 1;
  const out = [];
  for (let i = 0; i < count; i += 1) {
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5; x >>>= 0;
    out.push((x % 2 ** sf) / 2 ** sf);
  }
  return out;
};
