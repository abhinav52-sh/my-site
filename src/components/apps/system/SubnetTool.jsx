import React, { useState } from 'react';
import {
  ipv4Bits, ipv4Class, ipv4Flags, ipv4Split, ipv4Subnet, ipv4ToString, ipv6Compressed, ipv6Expanded,
  ipv6Subnet, ipv6Types, looksLikeIPv6, parseIPv4Cidr, parseIPv6Cidr,
} from '../../../utils/tools/subnet';
import { Field, Note, Row, Rows, Section, ToolHead } from './common';

const Bits = ({ value, prefix, label }) => {
  const bits = ipv4Bits(value);
  const octets = [0, 1, 2, 3].map(o => bits.slice(o * 8, o * 8 + 8));
  return (
    <span className="sys-bits" aria-label={`${label}: ${octets.map(o => o.join('')).join('.')}, first ${prefix} bits are the network`}>
      {octets.map((o, oi) => (
        <span key={oi} aria-hidden="true">
          {o.map((b, bi) => (oi * 8 + bi < prefix ? <b key={bi}>{b}</b> : <React.Fragment key={bi}>{b}</React.Fragment>))}
        </span>
      ))}
    </span>
  );
};

const big = (n) => n.toLocaleString('en');

const V4 = ({ parsed }) => {
  const [split, setSplit] = useState('4');
  const s = ipv4Subnet(parsed.ip, parsed.prefix);
  const flags = ipv4Flags(parsed.ip);
  const sp = split.trim() === '' ? null : ipv4Split(s.network, parsed.prefix, split);
  const ip = ipv4ToString;
  return (
    <>
      <Rows>
        <Row label="Network" big copy={`${ip(s.network)}/${s.prefix}`}>{ip(s.network)}/{s.prefix}</Row>
        <Row label="Usable hosts" big note={s.note}>{big(s.hosts)}</Row>
        <Row label="First host" copy={ip(s.firstHost)}>{ip(s.firstHost)}</Row>
        <Row label="Last host" copy={ip(s.lastHost)}>{ip(s.lastHost)}</Row>
        <Row label="Broadcast">{s.broadcast === null ? 'None' : ip(s.broadcast)}</Row>
        <Row label="Mask" copy={ip(s.mask)}>{ip(s.mask)}</Row>
        <Row label="Wildcard" copy={ip(s.wildcard)}>{ip(s.wildcard)}</Row>
        <Row label="Addresses">{big(s.size)}</Row>
        <Row label="Class" note="Classful addressing is historical; routing has used prefixes since 1993 (RFC 1519).">{ipv4Class(parsed.ip)}</Row>
        <Row label="Address type" note={flags.length ? flags.map(f => `${f.cidr}, ${f.rfc}`).join('; ') : null}>
          {flags.length ? flags.map(f => f.name).join(', ') : 'Public (no special-purpose range)'}
        </Row>
      </Rows>

      <Section title="Binary">
        <Rows>
          <Row label="Address"><Bits value={parsed.ip} prefix={s.prefix} label="Address" /></Row>
          <Row label="Mask"><Bits value={s.mask} prefix={s.prefix} label="Mask" /></Row>
        </Rows>
        <Note>Network bits are marked; the remaining {32 - s.prefix} host bits are plain.</Note>
      </Section>

      <Section title="Split">
        <div className="sys-form">
          <Field id="sys-split" label="Subnets needed" error={sp?.error}>
            <input id="sys-split" className="input" inputMode="numeric" value={split} onChange={e => setSplit(e.target.value)} />
          </Field>
        </div>
        {sp && !sp.error && (
          <>
            <p className="sys-note">
              {sp.count} × /{sp.newPrefix}{Number(split) !== sp.count ? ` (rounded up from ${split} to a power of two)` : ''}, {big(sp.perSubnet)} usable host{sp.perSubnet === 1 ? '' : 's'} each.
            </p>
            <ul className="sys-kv" aria-label="Subnets">
              {sp.list.map(x => (
                <li key={x.network}>
                  <span>{ip(x.network)}/{x.prefix}</span>
                  <span>{x.prefix >= 31 ? `${ip(x.firstHost)} to ${ip(x.lastHost)}` : `${ip(x.firstHost)} to ${ip(x.lastHost)}, bcast ${ip(x.last)}`}</span>
                </li>
              ))}
            </ul>
            {sp.hidden > 0 && <Note>{big(sp.hidden)} more not listed.</Note>}
          </>
        )}
      </Section>
    </>
  );
};

const pow2 = (bits) => (bits <= 53 ? big(2 ** bits) : `2^${bits}`);

const V6 = ({ parsed }) => {
  const s = ipv6Subnet(parsed.ip, parsed.prefix);
  const types = ipv6Types(parsed.ip);
  const compressed = ipv6Compressed(parsed.ip);
  return (
    <Rows>
      <Row label="Compressed" big copy={compressed}>{compressed}</Row>
      <Row label="Expanded" copy={ipv6Expanded(parsed.ip)}>{ipv6Expanded(parsed.ip)}</Row>
      <Row label="Network" copy={`${ipv6Compressed(s.network)}/${parsed.prefix}`}>{ipv6Compressed(s.network)}/{parsed.prefix}</Row>
      <Row label="Last address">{ipv6Compressed(s.last)}</Row>
      <Row label="Addresses">{pow2(128 - parsed.prefix)}</Row>
      <Row label="Address type" note={types.map(t => t.rfc).join('; ') || null}>{types.length ? types.map(t => t.name).join(', ') : 'Reserved or unassigned'}</Row>
      {parsed.zone && <Row label="Zone" note="A zone index names the local interface; it is not part of the address.">{parsed.zone}</Row>}
    </Rows>
  );
};

const SubnetTool = () => {
  const [input, setInput] = useState('192.168.10.37/26');
  const v6 = looksLikeIPv6(input);
  const parsed = input.trim() ? (v6 ? parseIPv6Cidr(input) : parseIPv4Cidr(input)) : null;
  const assumed = parsed && !parsed.error && parsed.assumed;

  return (
    <>
      <ToolHead title="Subnet">Works out an IPv4 or IPv6 network from an address and prefix, calculated in this browser.</ToolHead>
      <div className="sys-form sys-form--wide">
        <Field id="sys-cidr" label="Address with prefix or mask" error={parsed?.error}
          hint={assumed ? `No prefix given, so /${v6 ? 128 : 32} is assumed.` : 'For example 192.168.10.37/26, 10.0.0.1 255.255.255.0 or fd00::1/64.'}>
          <input id="sys-cidr" className="input" value={input} spellCheck={false} autoComplete="off"
            onChange={e => setInput(e.target.value)} aria-invalid={!!parsed?.error} />
        </Field>
      </div>
      {parsed && !parsed.error && (v6 ? <V6 parsed={parsed} /> : <V4 parsed={parsed} />)}
    </>
  );
};

export default SubnetTool;
