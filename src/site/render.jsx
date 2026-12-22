// Build-time renderer: page name in, HTML strings out. Never shipped.
import { renderToStaticMarkup } from 'react-dom/server';
import { PAGES, PERSON, SITE } from './content.js';
import { Layout } from './Layout.jsx';
import Home from './Home.jsx';
import NotFound from './NotFound.jsx';
import Thesis from './work/Thesis.jsx';
import IotDevices from './work/IotDevices.jsx';
import TicketApp from './work/TicketApp.jsx';
import DiscountMate from './work/DiscountMate.jsx';
import MiningHelmet from './work/MiningHelmet.jsx';
import PatrolRobot from './work/PatrolRobot.jsx';

const BODY = { home: Home, 'ticket-app': TicketApp, discountmate: DiscountMate, thesis: Thesis, 'iot-devices': IotDevices, 'mining-helmet': MiningHelmet, 'patrol-robot': PatrolRobot, 'not-found': NotFound };

// Runs before first paint: the saved colour scheme, and links made for the
// old site (/?open=…), where the desktop lived at the root.
const BOOT = `(function(){var d=document.documentElement,q=new URLSearchParams(location.search),o=q.get('open');`
  + `try{var t=localStorage.getItem('site-theme');if(t==='light'||t==='dark')d.dataset.theme=t}catch(e){}`
  + `if(location.pathname==='/'&&(o||q.get('theme')||q.get('term'))){`
  + `var m={proj_apt:'/work/thesis/',proj_pipeline:'/work/iot-devices/',proj_helmet:'/work/mining-helmet/',proj_capstone:'/work/discountmate/',proj_tickets:'/work/ticket-app/',proj_robot:'/work/patrol-robot/',signal_courier:'/game/',about:'/',projects:'/#work',contact:'/#contact'};`
  + `location.replace(m.hasOwnProperty(o)?m[o]:'/os/'+location.search)}})()`;

// Same-origin links open almost instantly in browsers that support this.
const SPECULATION = {
  prerender: [{ where: { or: [{ href_matches: '/' }, { href_matches: '/work/*' }] }, eagerness: 'moderate' }],
  prefetch: [{ where: { or: [{ href_matches: '/os/*' }, { href_matches: '/game/*' }] }, eagerness: 'moderate' }],
};

const Head = ({ name }) => {
  const p = PAGES[name];
  const url = `${SITE}${p.path}`;
  return (
    <>
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>{p.title}</title>
      <meta name="description" content={p.description} />
      <script dangerouslySetInnerHTML={{ __html: BOOT }} />
      <link rel="preload" href="/fonts/site-sans.woff2" as="font" type="font/woff2" crossOrigin="" />
      {name === 'home' && <link rel="preload" href="/img/dots.bin" as="fetch" crossOrigin="" />}
      <meta name="theme-color" content="#e4eeec" />
      <meta name="color-scheme" content="light dark" />
      <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
      <link rel="icon" type="image/png" sizes="192x192" href="/pwa-192.png" />
      <link rel="apple-touch-icon" href="/pwa-192.png" />
      {p.noindex ? <meta name="robots" content="noindex" /> : (
        <>
          <link rel="canonical" href={url} />
          <meta property="og:type" content="website" />
          <meta property="og:url" content={url} />
          <meta property="og:title" content={p.title} />
          <meta property="og:description" content={p.description} />
          <meta property="og:image" content={`${SITE}/img/og.png`} />
          <meta property="og:image:width" content="1200" />
          <meta property="og:image:height" content="630" />
          <meta property="og:image:alt" content="Abhinav Sharma" />
          <meta name="twitter:card" content="summary_large_image" />
        </>
      )}
      {name === 'home' && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PERSON) }} />}
      <script type="speculationrules" dangerouslySetInnerHTML={{ __html: JSON.stringify(SPECULATION) }} />
      <script defer src="/ga.js" />
    </>
  );
};

export function renderPage(name) {
  const Body = BODY[name];
  if (!Body) throw new Error(`site-pages: no page called "${name}"`);
  return {
    head: renderToStaticMarkup(<Head name={name} />),
    body: renderToStaticMarkup(<Layout home={name === 'home'}><Body /></Layout>),
  };
}
