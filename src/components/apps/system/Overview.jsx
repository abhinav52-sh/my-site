import React, { useEffect, useState } from 'react';
import { useOS } from '../../../context/OSContext';
import { THEMES } from '../../../data/themes';
import { formatUptime } from '../../../data/systemData';
import { fromClientHints, parseUserAgent, platformFromUA } from '../../../utils/tools/useragent';
import { utcOffset } from '../../../utils/tools/time';
import { CopyButton, Row, Rows, Section, ToolHead } from './common';
import { useMedia, useNow, useOnline } from './hooks';

const probeLocalStorage = () => {
  try {
    const k = '__sys_probe__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return true;
  } catch { return false; }
};

const Overview = ({ live }) => {
  const { osTheme, windowMode } = useOS();
  const now = useNow(live, 1000);
  const online = useOnline();
  const standalone = useMedia('(display-mode: standalone)');
  const reduced = useMedia('(prefers-reduced-motion: reduce)');
  const dark = useMedia('(prefers-color-scheme: dark)');
  const light = useMedia('(prefers-color-scheme: light)');
  const coarse = useMedia('(pointer: coarse)');
  const [hints, setHints] = useState(null);
  const [storageOk] = useState(probeLocalStorage);
  const [swControlled, setSwControlled] = useState(() => !!navigator.serviceWorker?.controller);

  useEffect(() => {
    let cancelled = false;
    navigator.userAgentData?.getHighEntropyValues?.(['fullVersionList', 'platformVersion', 'architecture', 'bitness', 'model'])
      .then(v => { if (!cancelled) setHints(v); })
      .catch(() => {});
    const sw = navigator.serviceWorker;
    const onController = () => setSwControlled(!!sw.controller);
    sw?.addEventListener('controllerchange', onController);
    return () => { cancelled = true; sw?.removeEventListener('controllerchange', onController); };
  }, []);

  const uad = navigator.userAgentData;
  const ua = navigator.userAgent;
  const ch = uad ? fromClientHints(uad.brands, hints?.fullVersionList) : null;
  const parsed = parseUserAgent(ua);
  const browser = ch?.browser ? `${ch.browser} ${ch.version || ''}`.trim() : parsed.browser ? `${parsed.browser} ${parsed.version || ''}`.trim() : 'Not identified';
  const engineName = ch?.engine || parsed.engine;
  const engineVer = ch?.engine ? ch.engineVersion : parsed.engineVersion;
  const engine = engineName ? `${engineName}${engineVer ? ` ${engineVer}` : ''}` : 'Not identified';
  const source = ch ? 'User-Agent Client Hints' : 'User-Agent string';
  const platformName = uad?.platform || platformFromUA(ua) || navigator.platform || 'Not reported';
  const platformBits = [hints?.platformVersion, hints?.architecture && `${hints.architecture}${hints.bitness ? `-${hints.bitness}` : ''}`, hints?.model].filter(Boolean).join(', ');
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Not reported';
  const offset = utcOffset(new Date(now));
  const langs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]).join(', ');
  const cores = navigator.hardwareConcurrency;
  const memory = navigator.deviceMemory;
  const swSupported = 'serviceWorker' in navigator;
  const scheme = dark ? 'Dark' : light ? 'Light' : 'No preference';
  const uptime = formatUptime(now - performance.timeOrigin);

  const rows = [
    ['Browser', browser, `From the ${source}.`],
    ['Engine', engine],
    ['Platform', platformBits ? `${platformName} ${platformBits}` : platformName],
    ['Languages', langs],
    ['Time zone', `${tz} (${offset})`],
    ['CPU threads', cores ? String(cores) : 'Not exposed', cores ? 'Logical cores, as reported to web pages.' : null],
    ['Device memory', memory ? `${memory} GB` : 'Not exposed by this browser', memory ? 'A rounded bucket, not the exact amount.' : null],
    ['Touch points', `${navigator.maxTouchPoints ?? 0}${coarse ? ' (coarse pointer)' : ''}`],
    ['Network', online ? 'Online' : 'Offline'],
    ['Cookies', navigator.cookieEnabled ? 'Enabled' : 'Blocked'],
    ['Local storage', storageOk ? 'Available' : 'Blocked'],
    ['Running as', standalone ? 'Installed app (standalone)' : 'Browser tab'],
    ['Service worker', !swSupported ? 'Not supported' : swControlled ? 'Controlling this page' : 'Not controlling this page'],
    ['Reduced motion', reduced ? 'Requested' : 'Not requested'],
    ['Colour scheme', scheme],
    ['AbhinavOS scheme', THEMES[osTheme]?.name || osTheme],
    ['Window layout', windowMode === 'tile' ? 'Tiling' : 'Floating'],
    ['Page open for', uptime],
  ];
  const asText = rows.map(([k, v]) => `${k}: ${v}`).join('\n');

  return (
    <>
      <ToolHead title="Overview">What this browser reports about itself and this device, shown here and sent nowhere.</ToolHead>
      <Section title="This session" aside={<CopyButton value={asText} label="Copy all as text" />}>
        <Rows>
          {rows.map(([label, value, note]) => <Row key={label} label={label} note={note}>{value}</Row>)}
        </Rows>
      </Section>
    </>
  );
};

export default Overview;
