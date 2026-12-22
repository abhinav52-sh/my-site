import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { useOS } from '../../context/OSContext';
import { THEMES, THEME_ORDER } from '../../data/themes';
import { matchThemeKey } from '../../data/themeMigration';
import { APPS, GAMES, PROJECTS, SITE_LINKS } from '../../data/apps';
import { USER_PROFILE, EDUCATION, SKILL_GROUPS, WORK_EXPERIENCE } from '../../data/userProfile';
import { isCoarsePointer } from '../../utils/swipe';
import './terminal.css';

/* ── app names ────────────────────────────────────────────────────────── */

// `open helmet`, `open tetris`: registry keys without their group prefix.
const shortName = (key) => key.replace(/^(game|proj)_/, '');
const APP_KEYS = Object.keys(APPS);
const TOOL_KEYS = ['terminal', 'skills', 'notepad', 'settings'];
const titleOf = (key) => APPS[key].title;
// The name typed after `open`, where the id itself would puzzle people.
const TYPED = { proj_tickets: 'tickets', skills: 'tools', about: 'site', projects: 'work', signal_courier: 'drive', proj_apt: 'thesis', proj_pipeline: 'iot', proj_capstone: 'discountmate' };
const typed = (key) => TYPED[key] || shortName(key);

const resolveApp = (raw) => {
  const q = raw.trim().toLowerCase();
  if (!q) return null;
  if (q === 'courier') return 'signal_courier';
  return APP_KEYS.find(k => [k, shortName(k), typed(k), titleOf(k).toLowerCase()].includes(q)) || null;
};
const resolveGame = (raw) => {
  const key = resolveApp(raw);
  return key && GAMES.includes(key) ? key : null;
};

/* ── command table ────────────────────────────────────────────────────── */

// [usage, description] per group; the first word of usage is the command.
const HELP = [
  ['Me', [
    ['about', 'Who I am, in short'],
    ['projects', 'What I have built'],
    ['experience', 'Where I have worked'],
    ['skills', 'Skills by group'],
    ['contact', 'Email and links'],
    ['resume', 'Download my resume (PDF)'],
  ]],
  ['Apps', [
    ['ls', 'List everything you can open'],
    ['open <name>', 'Open an app or a page'],
    ['game <name>', 'Open one of the five games'],
    ['drive', 'Drive through my work in 3D'],
  ]],
  ['System', [
    ['theme [name]', 'List the colour schemes, or switch'],
    ['tile', 'Tile windows side by side'],
    ['float', 'Let windows float freely'],
    ['dots [on|off]', 'The dots behind the windows'],
    ['sound [on|off]', 'System sounds'],
    ['history', 'Commands you have run'],
    ['clear', 'Clear the screen (Ctrl+L)'],
    ['exit', 'Close the terminal'],
  ]],
  ['Utilities', [
    ['date', 'Local date and time'],
    ['now', 'ISO time and Unix epoch'],
    ['echo <text>', 'Print text'],
    ['uuid', 'A random UUID'],
    ['sha256 <text>', 'SHA-256 hash of the text'],
    ['base64 [-d] <text>', 'Encode, or decode with -d'],
    ['chirp <text>', 'Play the text as sound'],
  ]],
];

const ALIASES = { apps: 'ls', whoami: 'about' };
const PRIMARY = ['help', ...HELP.flatMap(([, rows]) => rows.map(([usage]) => usage.split(' ')[0]))].sort();
const COMMANDS = [...PRIMARY, ...Object.keys(ALIASES)].sort();

// Candidates for the word after a command: [value, note].
const argCandidates = (cmd) => {
  switch (cmd) {
    case 'open': return APP_KEYS.map(k => [typed(k), titleOf(k)]);
    case 'game': return GAMES.map(k => [shortName(k), titleOf(k)]);
    case 'theme': return THEME_ORDER.map(k => [k, THEMES[k].mode]);
    case 'sound': case 'dots': return [['on', ''], ['off', '']];
    case 'base64': return [['-d', 'decode']];
    case 'help': return PRIMARY.map(c => [c, '']);
    default: return [];
  }
};

// What Tab would complete. The argument is everything after the command,
// so titles with spaces ("tic tac toe") still match.
const complete = (text) => {
  const m = /^(\s*)(\S+)(\s+)(.*)$/.exec(text);
  if (!m) {
    const word = text.trimStart();
    const start = text.length - word.length;
    // An empty line lists the real commands; aliases only complete once typed.
    const pool = word ? COMMANDS : PRIMARY;
    return { start, items: pool.filter(c => c.startsWith(word.toLowerCase())).map(c => [c, '']) };
  }
  const cmd = ALIASES[m[2].toLowerCase()] || m[2].toLowerCase();
  const word = m[4].toLowerCase();
  const start = m[1].length + m[2].length + m[3].length;
  const items = argCandidates(cmd).filter(([value, note]) =>
    value.toLowerCase().startsWith(word) || (word && note.toLowerCase().startsWith(word)));
  return { start, items };
};

const commonPrefix = (list) => list.reduce((a, b) => {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return a.slice(0, i);
});

const distance = (a, b) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[a.length][b.length];
};
const closest = (word) => {
  let best = null;
  let score = Infinity;
  for (const c of COMMANDS) {
    const s = c.startsWith(word) ? 0.5 : distance(word, c);
    if (s < score) { best = c; score = s; }
  }
  return score <= Math.max(1, Math.ceil(word.length / 3)) ? best : null;
};

/* ── utilities ────────────────────────────────────────────────────────── */

const toBase64 = (text) => {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin);
};
const fromBase64 = (text) => {
  const bin = atob(text.replace(/\s+/g, ''));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, ch => ch.charCodeAt(0)));
};
const sha256 = async (text) => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
};
const bareUrl = (url) => url.replace(/^https?:\/\//, '');

// chirp: the AudioContext is made inside the Enter keypress (a user gesture,
// so mobile browsers allow sound); the modem code loads only on first use.
const SPARK = '▁▂▃▄▅▆▇█';
const playChirp = async (text, ctx) => {
  const m = await import('../../utils/tools/chirp.js');
  const bytes = m.textToBytes(text);
  const samples = m.encodeFrame(bytes, { sampleRate: ctx.sampleRate });
  const buf = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buf.copyToChannel(samples, 0);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  src.onended = () => ctx.close();
  src.start();
  const payload = m.symbolTrace(bytes).filter(t => t.part === 'payload').map(t => SPARK[Math.floor((t.value / 128) * SPARK.length)]).join('');
  return { bytes: bytes.length, ms: Math.round(m.airtime(bytes.length)), payload };
};

/* ── output pieces ────────────────────────────────────────────────────── */

const Err = ({ children }) => <div className="term-err">{children}</div>;
const Muted = ({ children }) => <div className="term-muted">{children}</div>;
const Rows = ({ rows, quietKeys }) => (
  <div className="term-rows">
    {rows.map(([a, b], i) => (
      <React.Fragment key={i}>
        <span className={quietKeys ? 'term-key term-muted' : 'term-key'}>{a}</span>
        <span className="term-val">{b}</span>
      </React.Fragment>
    ))}
  </div>
);
const Group = ({ label, children }) => (
  <div className="term-group">
    <div className="label term-heading">{label}</div>
    {children}
  </div>
);

const INTRO = (
  <>
    <div>This terminal works. Type a command, or click one to start. Shift+Tab leaves it.</div>
  </>
);

const TRY = ['help', 'about', 'projects', 'chirp hello', 'game snake'];

// Past prompts keep the chevron muted; only the live one carries the accent.
const Prompt = ({ live }) => (
  <span className="term-prompt" aria-hidden="true">
    <span className="term-user">abhinav@os</span> <span className="term-dir">~</span> <span className={live ? 'term-chev is-live' : 'term-chev'}>›</span>{' '}
  </span>
);

/* ── component ────────────────────────────────────────────────────────── */

let entryId = 0;

// Legacy /search?term=terminal%20help links arrive as "terminal help";
// the leading word only routed here, so it is dropped.
const cleanInitial = (text) => (text || '').replace(/[\r\n]+/g, ' ').replace(/^\s*(terminal|term|cmd|command|console|cli)\s+/i, '');

const Terminal = ({ win }) => {
  const { initialInput } = win;
  const os = useOS();
  // Output rows hold click handlers that outlive the render that made them,
  // so they call through a ref to the latest context value.
  const osRef = useRef(os);
  useEffect(() => { osRef.current = os; });

  const [entries, setEntries] = useState(() => [{ id: ++entryId, out: INTRO }]);
  const [input, setInput] = useState(() => cleanInitial(initialInput));
  const [caret, setCaret] = useState(() => cleanInitial(initialInput).length);
  const [selecting, setSelecting] = useState(false);
  const [focused, setFocused] = useState(false);
  const [past, setPast] = useState([]);
  const [pastIndex, setPastIndex] = useState(-1);
  const [menu, setMenu] = useState(null); // { items, index, start }
  const [ghostOff, setGhostOff] = useState(false);

  const rootRef = useRef(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);

  // Keep the prompt in view: scroll this app's own box, never its ancestors.
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries, menu]);

  useEffect(() => {
    if (menu && menu.index >= 0) menuRef.current?.children[menu.index]?.scrollIntoView({ block: 'nearest' });
  }, [menu]);

  const syncCaret = () => {
    const el = inputRef.current;
    if (!el) return;
    setCaret(el.selectionStart);
    setSelecting(el.selectionStart !== el.selectionEnd);
  };

  // Programmatic edits (history, completion) place the caret in a layout
  // effect, before the next keystroke can land. A deferred frame here once
  // let fast typing slip in ahead of the caret move.
  const pendingCaret = useRef(null);
  const setLine = (text, at = text.length) => {
    setInput(text);
    setCaret(at);
    setSelecting(false);
    pendingCaret.current = at;
  };
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (pendingCaret.current === null || !el) return;
    el.setSelectionRange(pendingCaret.current, pendingCaret.current);
    pendingCaret.current = null;
  });

  const ghost = (() => {
    if (!input || ghostOff || menu || caret !== input.length) return '';
    const { start, items } = complete(input);
    const word = input.slice(start);
    if (!word || !items.length) return '';
    const best = items[0][0];
    return best.toLowerCase().startsWith(word.toLowerCase()) && best.length > word.length ? best.slice(word.length) : '';
  })();

  const push = (cmd, out) => {
    const id = ++entryId;
    setEntries(list => [...list, { id, cmd, out }]);
    return id;
  };
  const fill = (id, out) => setEntries(list => list.map(e => (e.id === id ? { ...e, out } : e)));

  const appLink = (key, label) => (
    <button type="button" className="term-link" onClick={() => osRef.current.openApp(key)}>{label}</button>
  );

  // Returns the output node, or undefined for no output.
  const run = (line, id) => {
    const { openApp, closeApp, updateOSTheme, osTheme, setWindowMode, windowMode, isMobile,
      dotsOn, setDotsOn, soundEnabled, toggleSound } = osRef.current;
    const [first, ...rest] = line.split(/\s+/);
    const cmd = ALIASES[first.toLowerCase()] || first.toLowerCase();
    const args = line.slice(first.length).trim();

    switch (cmd) {
      case 'help': {
        if (args) {
          const row = HELP.flatMap(([, rows]) => rows).find(([usage]) => usage.split(' ')[0] === (ALIASES[args] || args));
          return row ? <Rows rows={[row]} /> : <Err>help: no command named &apos;{args}&apos;</Err>;
        }
        // One grid for every group, so the description column lines up.
        return (
          <>
            <div className="term-rows">
              {HELP.map(([label, rows]) => (
                <React.Fragment key={label}>
                  <div className="label term-heading">{label}</div>
                  {rows.map(([usage, desc]) => (
                    <React.Fragment key={usage}>
                      <span className="term-key">{usage}</span>
                      <span className="term-val">{desc}</span>
                    </React.Fragment>
                  ))}
                </React.Fragment>
              ))}
            </div>
            <Muted>Tab completes commands and app names. Up and Down recall commands.</Muted>
          </>
        );
      }

      case 'ls': {
        const groups = [['My work', PROJECTS], ['Apps', TOOL_KEYS], ['Games', [...GAMES, 'signal_courier']], ['Pages on the main site', SITE_LINKS]];
        return (
          <>
            {groups.map(([label, keys]) => (
              <Group key={label} label={label}>
                <Rows rows={keys.map(k => [appLink(k, typed(k)), <span className="term-muted">{titleOf(k)}</span>])} />
              </Group>
            ))}
            <Muted>Click a name, or type open &lt;name&gt;.</Muted>
          </>
        );
      }

      case 'open': {
        if (!args) return <Err>open: which app? Try ls.</Err>;
        const key = resolveApp(args);
        if (!key) return <Err>open: no app named &apos;{args}&apos;. Try ls.</Err>;
        openApp(key);
        return <div>Opening {titleOf(key)}.</div>;
      }

      case 'game': {
        if (!args) {
          return <Rows rows={GAMES.map(k => [appLink(k, shortName(k)), <span className="term-muted">{titleOf(k)}</span>])} />;
        }
        const key = resolveGame(args);
        if (!key) return <Err>game: no game named &apos;{args}&apos;. Try: {GAMES.map(shortName).join(', ')}</Err>;
        openApp(key);
        return <div>Opening {titleOf(key)}.</div>;
      }

      case 'drive':
        // Navigates to /game; the line shows while the page unloads.
        setTimeout(() => osRef.current.openApp('signal_courier'), 150);
        return <div>Starting the car.</div>;

      case 'about':
        return (
          <>
            <div className="term-strong">{USER_PROFILE.name}</div>
            <div>{USER_PROFILE.headline}</div>
            <div className="term-muted">{EDUCATION.degree}, {EDUCATION.date}</div>
            <div className="term-muted">{USER_PROFILE.location}</div>
          </>
        );

      case 'projects':
        return (
          <>
            <Rows rows={PROJECTS.map(k => [appLink(k, typed(k)), <span className="term-muted">{titleOf(k)}</span>])} />
            <Muted>Click a name, or type open &lt;name&gt;.</Muted>
          </>
        );

      case 'skills':
        return <Rows rows={SKILL_GROUPS.map(g => [g.label, g.items.join(', ')])} />;

      case 'experience':
        return (
          <div className="term-stack">
            {WORK_EXPERIENCE.map(job => (
              <div key={job.role}>
                <div className="term-strong">{job.role}</div>
                <div className="term-muted">{job.org}, {job.date}</div>
              </div>
            ))}
          </div>
        );

      case 'contact':
        return (
          <Rows rows={[
            ['email', <a className="term-link" href={`mailto:${USER_PROFILE.email}`}>{USER_PROFILE.email}</a>],
            ['linkedin', <a className="term-link" href={USER_PROFILE.linkedin} target="_blank" rel="noopener noreferrer">{bareUrl(USER_PROFILE.linkedin)}</a>],
            ['github', <a className="term-link" href={USER_PROFILE.github} target="_blank" rel="noopener noreferrer">{bareUrl(USER_PROFILE.github)}</a>],
          ]} />
        );

      case 'resume': {
        const a = document.createElement('a');
        a.href = '/resume.pdf';
        a.download = 'Abhinav-Sharma-resume.pdf';
        document.body.appendChild(a);
        a.click();
        a.remove();
        return <div>Downloading <a className="term-link" href="/resume.pdf" download="Abhinav-Sharma-resume.pdf">resume.pdf</a>.</div>;
      }

      case 'theme': {
        if (!args) {
          return (
            <>
              <Rows rows={THEME_ORDER.map(k => [
                k,
                <span>{THEMES[k].name} <span className="term-muted">{THEMES[k].mode}{k === osTheme ? ', current' : ''}</span></span>,
              ])} />
              <Muted>Type theme &lt;name&gt; to switch.</Muted>
            </>
          );
        }
        const key = matchThemeKey(args);
        if (!key) return <Err>theme: no colours named &apos;{args}&apos;. Try: {THEME_ORDER.join(', ')}</Err>;
        updateOSTheme(key);
        return <div>The colours are now {THEMES[key].name}.</div>;
      }

      case 'tile':
      case 'float': {
        if (args) return <Err>{cmd}: takes no arguments</Err>;
        setWindowMode(cmd);
        const note = isMobile ? ' Phones always show one window at a time.' : '';
        if (windowMode === cmd) return <div>Windows already {cmd === 'tile' ? 'tile' : 'float'}.{note}</div>;
        return <div>{cmd === 'tile' ? 'Windows now tile side by side.' : 'Windows now float.'}{note}</div>;
      }

      case 'robot': // it used to live on the desktop
        openApp('proj_robot');
        return <div>Opening {titleOf('proj_robot')}.</div>;

      case 'dots':
      case 'sound': {
        const on = cmd === 'sound' ? soundEnabled : dotsOn;
        const name = cmd === 'sound' ? 'Sound is' : 'The dots are';
        const a = args.toLowerCase();
        if (!a) return <div>{name} {on ? 'on' : 'off'}. Type {cmd} {on ? 'off' : 'on'} to change that.</div>;
        if (a !== 'on' && a !== 'off') return <Err>{cmd}: use {cmd} on or {cmd} off</Err>;
        if ((a === 'on') !== on) { if (cmd === 'sound') toggleSound(); else setDotsOn(a === 'on'); }
        return <div>{name} {a}.</div>;
      }

      case 'history':
        return <Rows quietKeys rows={[...past, line].map((c, i) => [String(i + 1).padStart(3), c])} />;

      case 'date':
        return <div>{new Date().toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'long' })}</div>;

      case 'now': {
        const d = new Date();
        return <Rows rows={[['iso', d.toISOString()], ['epoch', String(Math.floor(d.getTime() / 1000))]]} />;
      }

      case 'echo':
        return args ? <div>{args}</div> : undefined;

      case 'uuid':
        if (!globalThis.crypto?.randomUUID) return <Err>uuid: needs a secure (https) page</Err>;
        return <div>{crypto.randomUUID()}</div>;

      case 'sha256':
        if (!args) return <Err>sha256: give it some text, e.g. sha256 hello</Err>;
        if (!globalThis.crypto?.subtle) return <Err>sha256: needs a secure (https) page</Err>;
        sha256(args).then(hex => fill(id, <div>{hex}</div>), () => fill(id, <Err>sha256: could not hash that</Err>));
        return <Muted>hashing</Muted>;

      case 'chirp': {
        if (!args) return <Err>chirp: give it some text, e.g. chirp hello</Err>;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return <Err>chirp: this browser has no Web Audio</Err>;
        const ctx = new AC();
        playChirp(args, ctx).then(({ bytes, ms, payload }) => fill(id, (
          <div>
            <div>{bytes} bytes, {(ms / 1000).toFixed(2)} s on air, 1.4 to 3.4 kHz</div>
            <div className="term-muted">payload chirps, each bar is one cyclic shift</div>
            <div>{payload}</div>
            <div className="term-muted">To decode it, open this page on another device and press Listen in the same tool. <button type="button" className="term-link" onClick={() => osRef.current.openApp('skills', { initialTool: 'chirp', toolText: args, toolRequest: {} })}>Open Text to sound</button></div>
          </div>
        )), () => { ctx.close(); fill(id, <Err>chirp: could not play that</Err>); });
        return <Muted>encoding</Muted>;
      }

      case 'base64': {
        const decode = rest[0] === '-d' || rest[0] === '--decode';
        const text = decode ? args.replace(/^(-d|--decode)\s*/, '') : args;
        if (!text) return <Err>base64: give it some text, e.g. base64 hello</Err>;
        if (!decode) return <div>{toBase64(text)}</div>;
        try { return <div>{fromBase64(text)}</div>; } catch { return <Err>base64: that is not valid base64 text</Err>; }
      }

      case 'clear':
        return 'clear';

      case 'exit':
        closeApp('terminal');
        return undefined;

      default: {
        const app = resolveApp(line);
        if (app) {
          const word = GAMES.includes(app) ? 'game' : 'open';
          return <Err>{first}: command not found. Did you mean {word} {typed(app)}?</Err>;
        }
        const guess = closest(cmd);
        return <Err>{first}: command not found.{guess ? ` Did you mean ${guess}?` : ' Type help for the list.'}</Err>;
      }
    }
  };

  const submit = (text = input) => {
    const line = text.trim();
    setMenu(null);
    setGhostOff(false);
    setPastIndex(-1);
    setLine('');
    if (!line) { push('', undefined); return; }
    const id = ++entryId;
    const out = run(line, id);
    setPast(p => [...p, line]);
    if (out === 'clear') { setEntries([]); return; }
    setEntries(list => [...list, { id, cmd: line, out }]);
  };

  const applyCandidate = (start, value, finish) => {
    const text = input.slice(0, start) + value + (finish ? ' ' : '');
    setLine(text);
  };

  const onTab = (back) => {
    if (menu) {
      const n = menu.items.length;
      const next = back ? (menu.index - 1 + n) % n : (menu.index + 1) % n;
      applyCandidate(menu.start, menu.items[next][0], false);
      setMenu({ ...menu, index: next });
      return;
    }
    const { start, items } = complete(input.slice(0, caret));
    if (!items.length) return;
    if (items.length === 1) {
      applyCandidate(start, items[0][0], true);
      setGhostOff(false);
      return;
    }
    const word = input.slice(start, caret);
    const common = commonPrefix(items.map(i => i[0]));
    if (common.length > word.length) setLine(input.slice(0, start) + common);
    setMenu({ items, index: -1, start });
  };

  const onKeyDown = (e) => {
    const ctrl = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (ctrl && key === 'c') {
      const el = e.currentTarget;
      // Let the browser copy a selection, in the input or in the output above.
      if (el.selectionStart !== el.selectionEnd || window.getSelection?.()?.toString()) return;
      e.preventDefault();
      push(`${input}^C`, undefined);
      setPastIndex(-1);
      setMenu(null);
      setLine('');
      return;
    }
    if (ctrl && key === 'l') {
      e.preventDefault();
      setEntries([]);
      setMenu(null);
      return;
    }
    if (e.key === 'Tab') {
      if (e.shiftKey && !menu) return; // let keyboard users leave the terminal
      e.preventDefault();
      onTab(e.shiftKey);
      return;
    }
    if (menu && e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setMenu(null);
      return;
    }
    if (menu && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      onTab(e.key === 'ArrowUp');
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
      return;
    }
    if ((e.key === 'ArrowRight' || e.key === 'End') && ghost) {
      e.preventDefault();
      setLine(input + ghost);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!past.length) return;
      const i = pastIndex === -1 ? past.length - 1 : Math.max(0, pastIndex - 1);
      setPastIndex(i);
      setLine(past[i]);
      setGhostOff(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (pastIndex === -1) return;
      const i = pastIndex + 1;
      setGhostOff(true);
      if (i < past.length) { setPastIndex(i); setLine(past[i]); } else { setPastIndex(-1); setLine(''); }
    }
  };

  const onChange = (e) => {
    const text = e.target.value.replace(/[\r\n]+/g, ' ');
    setInput(text);
    setCaret(e.target.selectionStart);
    setSelecting(false);
    setMenu(null);
    const type = e.nativeEvent?.inputType || '';
    setGhostOff(type.startsWith('delete') || type.startsWith('history'));
  };

  const focusInput = (e) => {
    if (e.target.closest('a, button, .term-menu')) return;
    if (window.getSelection?.()?.toString()) return;
    inputRef.current?.focus();
  };

  // The block caret sits over the character at the caret, or over a space
  // (or the first ghost character) at the end of the line.
  const atEnd = caret >= input.length;
  const under = atEnd ? (ghost ? ghost[0] : ' ') : input[caret];
  const ghostRest = atEnd && ghost ? ghost.slice(1) : '';

  return (
    <div className="app term" ref={rootRef} onClick={focusInput}>
      <div className="term-in">
        <div className="term-log" role="log" aria-live="polite" aria-label="Terminal output">
          {entries.map(({ id, cmd, out }) => (
            <div key={id} className="term-entry">
              {cmd !== undefined && (
                <div className="term-cmd"><Prompt /><span className="term-typed">{cmd}</span></div>
              )}
              {out && <div className="term-out">{out}</div>}
            </div>
          ))}
        </div>

        {entries.length === 1 && entries[0].cmd === undefined && (
          <div className="term-try">
            {TRY.map(line => (
              <button key={line} type="button" onClick={() => { submit(line); if (!isCoarsePointer) inputRef.current?.focus(); }}>{line}</button>
            ))}
          </div>
        )}

        <div className="term-line">
          <Prompt live />
          <div className="term-field">
            <div className={`term-mirror${focused ? ' is-focused' : ''}${selecting ? ' is-selecting' : ''}`} aria-hidden="true">
              {input.slice(0, caret)}
              <span className="term-caret">{under}</span>
              {atEnd ? '' : input.slice(caret + 1)}
              {ghostRest && <span className="term-ghost">{ghostRest}</span>}
            </div>
            <textarea
              ref={inputRef}
              className="term-input"
              rows={1}
              value={input}
              aria-label="Terminal command"
              onChange={onChange}
              onKeyDown={onKeyDown}
              onSelect={syncCaret}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              autoFocus={!isCoarsePointer}
              spellCheck="false"
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              enterKeyHint="send"
            />
          </div>
        </div>

        {menu && (
          <div className="term-menu" role="listbox" aria-label="Completions" ref={menuRef}>
            {menu.items.map(([value, note], i) => (
              <div
                key={value}
                role="option"
                aria-selected={i === menu.index}
                className={i === menu.index ? 'term-opt is-on' : 'term-opt'}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  applyCandidate(menu.start, value, true);
                  setMenu(null);
                  setGhostOff(false);
                  inputRef.current?.focus();
                }}
              >
                <span>{value}</span>
                {note && <span className="term-muted">{note}</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Terminal;
