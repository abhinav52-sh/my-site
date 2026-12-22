import React, { useEffect, useState } from 'react';
import { formatSeconds } from '../../../utils/tools/format';
import { Row, Rows, ToolHead, Unsupported } from './common';

const EVENTS = ['levelchange', 'chargingchange', 'chargingtimechange', 'dischargingtimechange'];

const read = (b) => ({ level: b.level, charging: b.charging, chargingTime: b.chargingTime, dischargingTime: b.dischargingTime });

const BatteryTool = () => {
  const supported = typeof navigator.getBattery === 'function';
  const [battery, setBattery] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!supported) return undefined;
    let manager = null;
    let cancelled = false;
    const update = () => { if (manager && !cancelled) setBattery(read(manager)); };
    navigator.getBattery().then(b => {
      if (cancelled) return;
      manager = b;
      EVENTS.forEach(e => b.addEventListener(e, update));
      update();
    }).catch(e => { if (!cancelled) setError(e?.message || 'refused'); });
    return () => {
      cancelled = true;
      if (manager) EVENTS.forEach(e => manager.removeEventListener(e, update));
    };
  }, [supported]);

  const timeLabel = (s, done) => {
    if (s === 0) return done;
    const t = formatSeconds(s);
    return t || 'Not reported';
  };

  return (
    <>
      <ToolHead title="Battery">Charge level and state from the Battery Status API, updated whenever the browser reports a change.</ToolHead>
      {!supported ? (
        <Unsupported>This browser does not expose battery status.</Unsupported>
      ) : error ? (
        <Unsupported>The browser refused to report battery status ({error}).</Unsupported>
      ) : !battery ? (
        <p className="sys-status">Reading…</p>
      ) : (
        <Rows>
          <Row label="Level" big unit="%">{Math.round(battery.level * 100)}</Row>
          <Row label="State">{battery.charging ? 'Charging' : 'On battery'}</Row>
          {battery.charging
            ? <Row label="Time to full">{timeLabel(battery.chargingTime, 'Full')}</Row>
            : <Row label="Time to empty">{timeLabel(battery.dischargingTime, 'Empty')}</Row>}
        </Rows>
      )}
      {supported && battery && battery.charging && battery.level === 1 && battery.chargingTime === 0 && (
        <p className="sys-note">Desktops without a battery usually report a full battery that is always charging.</p>
      )}
    </>
  );
};

export default BatteryTool;
