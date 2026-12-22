// Browser and engine from what the browser reports about itself. Prefer
// User-Agent Client Hints (navigator.userAgentData); fall back to parsing
// the User-Agent string, which browsers can and do freeze or spoof.

const GENERIC_BRANDS = /not.?a.?brand|chromium/i;

export const fromClientHints = (brands = [], fullVersionList = null) => {
  const list = (fullVersionList && fullVersionList.length ? fullVersionList : brands) || [];
  const specific = list.find(b => !GENERIC_BRANDS.test(b.brand));
  const chromium = list.find(b => /chromium/i.test(b.brand));
  const pick = specific || chromium;
  if (!pick) return null;
  return {
    browser: pick.brand,
    version: pick.version,
    engine: chromium ? 'Blink' : null,
    engineVersion: chromium ? chromium.version : null,
  };
};

const ver = (ua, re) => {
  const m = ua.match(re);
  return m ? m[1] : null;
};

export const parseUserAgent = (ua = '') => {
  if (!ua) return { browser: null, version: null, engine: null, engineVersion: null };
  const tests = [
    ['Edge', /Edg(?:e|A|iOS)?\/([\d.]+)/],
    ['Opera', /(?:OPR|OPT)\/([\d.]+)/],
    ['Samsung Internet', /SamsungBrowser\/([\d.]+)/],
    ['Vivaldi', /Vivaldi\/([\d.]+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/],
    ['Chrome', /(?:Chrome|CriOS)\/([\d.]+)/],
    ['Safari', /Version\/([\d.]+).*Safari\//],
  ];
  let browser = null; let version = null;
  for (const [name, re] of tests) {
    const v = ver(ua, re);
    if (v) { browser = name; version = v; break; }
  }
  const ios = /\b(iPhone|iPad|iPod)\b/.test(ua) || (/Macintosh/.test(ua) && /Mobile\//.test(ua));
  let engine = null; let engineVersion = null;
  if (ios) { engine = 'WebKit'; engineVersion = ver(ua, /AppleWebKit\/([\d.]+)/); }
  else if (/Gecko\/\d/.test(ua) && /Firefox\//.test(ua)) { engine = 'Gecko'; engineVersion = ver(ua, /rv:([\d.]+)/); }
  else if (/Chrome\/|Chromium\//.test(ua)) { engine = 'Blink'; engineVersion = ver(ua, /Chrom(?:e|ium)\/([\d.]+)/); }
  else if (/AppleWebKit\//.test(ua)) { engine = 'WebKit'; engineVersion = ver(ua, /AppleWebKit\/([\d.]+)/); }
  return { browser, version, engine, engineVersion };
};

export const platformFromUA = (ua = '') => {
  if (/Android/.test(ua)) return 'Android';
  if (/\b(iPhone|iPod)\b/.test(ua)) return 'iOS';
  if (/\biPad\b/.test(ua)) return 'iPadOS';
  if (/Windows/.test(ua)) return 'Windows';
  if (/CrOS/.test(ua)) return 'ChromeOS';
  if (/Mac OS X|Macintosh/.test(ua)) return 'macOS';
  if (/Linux/.test(ua)) return 'Linux';
  return null;
};
