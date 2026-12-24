// A small working copy of how the ticket app behaves: a home page that loads
// as you scroll, search, payment, and a live chat between two phones.
import { esc, icon, money, stage } from './kit.js';

export const EVENTS = [
  ['Harbour Lights', 'Music', 'Sat 14 Mar, 7:30 pm', 'Pier Hall', 48, 0], ['Night Market Comedy', 'Comedy', 'Fri 20 Mar, 8:00 pm', 'The Cellar', 25, 1],
  ['City Finals', 'Sports', 'Sun 22 Mar, 3:00 pm', 'North Arena', 60, 2], ['Paper Boats', 'Theatre', 'Thu 26 Mar, 7:00 pm', 'Little Theatre', 35, 3],
  ['Low Tide', 'Music', 'Sat 28 Mar, 9:00 pm', 'Warehouse 9', 30, 4], ['Open Mic Final', 'Comedy', 'Wed 1 Apr, 8:00 pm', 'The Cellar', 15, 5],
  ['Coastal Cup', 'Sports', 'Sat 4 Apr, 1:00 pm', 'Bay Oval', 42, 6], ['The Long Way Up', 'Theatre', 'Fri 10 Apr, 7:30 pm', 'Pier Hall', 38, 7],
].map(([title, kind, when, venue, price, art], id) => ({ id, title, kind, when, venue, price, art }));
const KINDS = ['All', 'Music', 'Comedy', 'Sports', 'Theatre'];

// Posters are drawn, not photographed.
export const HUES = [['#3b2a8c', '#ff9fc6'], ['#d3246f', '#ffcd42'], ['#0a6fbd', '#8bdb90'], ['#ffcd42', '#6440d6'], ['#0b2027', '#74c6f8'], ['#ff8a5c', '#0b2027'], ['#1c8540', '#fff3c4'], ['#ff9fc6', '#3b2a8c']];
const poster = (e) => {
  const [a, b] = HUES[e.art];
  const ring = Array.from({ length: 5 }, (_, i) => `<circle cx="150" cy="70" r="${14 + i * 17}"/>`).join('');
  const bars = Array.from({ length: 13 }, (_, i) => { const h = 18 + 52 * Math.abs(Math.sin(i * 1.3 + e.art)); return `<rect x="${10 + i * 22}" y="${100 - h}" width="13" height="${h}" rx="6.5"/>`; }).join('');
  const art = {
    Music: `<g fill="${b}">${bars}</g>`, Sports: `<g fill="none" stroke="${b}" stroke-width="7">${ring}</g>`,
    Comedy: `<g fill="${b}"><circle cx="105" cy="58" r="16"/><circle cx="195" cy="58" r="16"/></g><path d="M80 90q70 66 140 0" fill="none" stroke="${b}" stroke-width="13" stroke-linecap="round"/>`,
    Theatre: `<g fill="${b}"><path d="M0 0h70q-6 80-70 104zM300 0h-70q6 80 70 104z"/><circle cx="150" cy="92" r="24"/></g>`,
  }[e.kind];
  return `<svg class="tk__art" viewBox="0 0 300 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="300" height="130" fill="${a}"/>${art}</svg>`;
};
const REPLIES = ['Hi! Yes, they are still available.', 'They are seated together, near the front.', 'I send them as soon as you pay in the app.', 'Any time. Enjoy the show!'];

export default function mount(el, { reduced } = {}) {
  const s = stage(el, 'tickets');
  const two = el.dataset.phones === '2';
  s.root.innerHTML = `<div class="ph" data-me="buyer"></div>${two ? '<div class="ph ph--b" data-me="seller"></div>' : ''}`;
  const [buyer, seller] = s.root.querySelectorAll('.ph');
  const st = { view: 'home', kind: 'All', q: '', shown: 3, loading: false, ev: EVENTS[0], qty: 1, bought: [], chat: [], unread: 0, typed: false, said: 0, pay: 'idle' };

  const found = () => EVENTS.filter((e) => (st.kind === 'All' || e.kind === st.kind) && `${e.title} ${e.venue}`.toLowerCase().includes(st.q.toLowerCase()));
  const card = (e) => `<button class="tk__card" data-ev="${e.id}">${poster(e)}<span class="tk__row"><b>${e.title}</b><b class="tk__price">${money(e.price)}</b></span><span class="tk__sub">${icon('date')}${e.when}</span><span class="tk__sub">${icon('pin')}${e.venue}</span></button>`;
  const list = () => { const all = found(); return all.length ? all.slice(0, st.shown).map(card).join('') + (st.shown < all.length ? '<div class="tk__card tk__ghost" aria-hidden="true"><i></i><i></i><i></i></div>' : '') : '<p class="tk__none">No events found.</p>'; };
  const head = (title) => `<div class="tk__bar"><button data-go="back" aria-label="Back">${icon('back')}</button><b>${title}</b></div>`;
  const thread = (me) => `<div class="tk__log" role="log">${st.chat.map((m) => `<p class="${m.from === me ? 'is-me' : ''}">${esc(m.text)}</p>`).join('') || '<p class="tk__hint">Say something. It arrives on the other phone straight away.</p>'}</div>
    <form class="tk__say"><input aria-label="Message" placeholder="${me === 'buyer' ? 'Ask the seller' : 'Reply as the seller'}" autocomplete="off" maxlength="90"><button aria-label="Send">${icon('send')}</button></form>`;
  const tabs = () => `<nav class="tk__tabs">${[['home', 'home', 'Home'], ['tickets', 'ticket', 'Tickets'], ['chat', 'chat', 'Chat']].map(([v, i, n]) => `<button data-go="${v}" ${st.view === v ? 'aria-current="page"' : ''}>${icon(i)}${n}${v === 'chat' && st.unread ? '<em aria-label="unread"></em>' : ''}</button>`).join('')}</nav>`;

  const VIEW = {
    home: () => `<div class="tk__top"><b class="tk__h">Discover events</b><label class="tk__find">${icon('search')}<input type="search" aria-label="Search events" placeholder="Search events, venues" value="${esc(st.q)}"></label>
      <div class="tk__kinds">${KINDS.map((k) => `<button data-kind="${k}" aria-pressed="${k === st.kind}">${k}</button>`).join('')}</div></div><div class="tk__list" data-list>${list()}</div>${tabs()}`,
    event: () => `${head('Event')}<div class="tk__list">${poster(st.ev)}<b class="tk__h">${st.ev.title}</b><span class="tk__sub">${icon('date')}${st.ev.when}</span><span class="tk__sub">${icon('pin')}${st.ev.venue}</span>
      <div class="tk__qty"><span>General admission<br><b>${money(st.ev.price)}</b></span><span><button data-q="-1" aria-label="One fewer">-</button><b aria-live="polite">${st.qty}</b><button data-q="1" aria-label="One more">+</button></span></div>
      <button class="tk__btn tk__btn--line" data-go="chat">${icon('chat')}Chat with the seller</button></div><div class="tk__foot"><span>Total<b>${money(st.ev.price * st.qty)}</b></span><button class="tk__btn" data-go="checkout">Buy tickets</button></div>`,
    checkout: () => (st.pay === 'done'
      ? `<div class="tk__done"><span class="tk__tick">${icon('tick')}</span><b class="tk__h">Payment successful</b><p>Your tickets are booked.</p><button class="tk__btn" data-go="tickets">View tickets</button></div>`
      : `${head('Checkout')}<div class="tk__list"><div class="tk__sum"><b>${st.ev.title}</b><span>${st.ev.when}</span><span>${st.ev.venue}</span><hr><span class="tk__row">Quantity<b>x ${st.qty}</b></span><span class="tk__row">Total<b class="tk__price">${money(st.ev.price * st.qty)}</b></span></div>
        <p class="tk__sub">${{ idle: 'No real money moves here.', opening: 'Opening the payment page', open: 'Paid on the payment page? The app checks before it books.', checking: 'Checking the payment' }[st.pay]}</p></div>
        <div class="tk__foot"><button class="tk__btn" data-pay ${st.pay === 'opening' || st.pay === 'checking' ? 'disabled' : ''}>${st.pay === 'open' || st.pay === 'checking' ? 'I have paid, check it' : 'Pay now'}</button></div>`),
    tickets: () => `<div class="tk__top"><b class="tk__h">Tickets</b></div><div class="tk__list">${st.bought.map((t) => `<div class="tk__stub"><b>${t.ev.title}</b><span>${t.ev.when}</span><span>${t.qty} x general admission</span><i aria-hidden="true">${Array.from(t.ref, (c) => `<u style="width:${1 + (c.charCodeAt(0) % 4)}px"></u>`).join('').repeat(3)}</i><small>Ref ${t.ref}</small></div>`).join('') || '<p class="tk__none">Tickets you buy show up here.</p>'}</div>${tabs()}`,
    chat: () => `${head('Seller')}<div class="tk__about">${esc(st.ev.title)}<b>${money(st.ev.price)}</b></div>${thread('buyer')}`,
  };
  const down = (ph) => { const log = ph?.querySelector('.tk__log'); if (log) log.scrollTop = log.scrollHeight; };
  const paint = (keep) => {
    const top = keep ? buyer.querySelector('.tk__list')?.scrollTop : 0;
    const name = document.activeElement && buyer.contains(document.activeElement) ? document.activeElement.dataset : null;
    buyer.innerHTML = VIEW[st.view]();
    if (top) buyer.querySelector('.tk__list').scrollTop = top;
    if (name) { // keep the keyboard where it was
      const key = Object.entries(name)[0];
      (key && buyer.querySelector(`[data-${key[0]}="${key[1]}"]`) || buyer.querySelector('button, input'))?.focus({ preventScroll: true });
    }
    const list_ = buyer.querySelector('[data-list]');
    if (list_) s.on(list_, 'scroll', more, { passive: true });
    down(buyer);
  };
  const paintSeller = () => {
    if (!seller) return;
    const n = st.bought.reduce((a, t) => a + (t.ev === st.ev ? t.qty : 0), 0);
    const draft = seller.querySelector('input')?.value, had = seller.contains(document.activeElement);
    seller.innerHTML = `<div class="tk__top"><b class="tk__h">Your listing</b><div class="tk__mine">${poster(st.ev)}<span class="tk__row"><b>${esc(st.ev.title)}</b><b class="tk__price">${n ? `${n} sold` : 'On sale'}</b></span></div></div>${thread('seller')}`;
    const box = seller.querySelector('input'); if (draft) box.value = draft; if (had) box.focus({ preventScroll: true });
    down(seller);
  };
  function more(e) {
    const box = e.target;
    if (st.loading || st.shown >= found().length || box.scrollTop + box.clientHeight < box.scrollHeight - 90) return;
    st.loading = true;
    s.after(reduced ? 0 : 550, () => { st.loading = false; st.shown += 2; if (st.view === 'home') box.innerHTML = list(); });
  }
  const go = (view) => {
    if (view === 'back') view = st.view === 'checkout' ? 'event' : st.view === 'chat' && st.from === 'event' ? 'event' : 'home';
    if (view === 'chat') { st.from = st.view; st.unread = 0; }
    if (view === 'checkout') st.pay = 'idle';
    st.view = view; paint();
  };
  const say = (from, text) => {
    st.chat.push({ from, text });
    if (from === 'seller') { st.typed = !st.auto; if (st.view !== 'chat') st.unread++; }
    if (st.view === 'chat' || from === 'seller') paint(true);
    paintSeller();
    if (from === 'buyer' && !st.typed) { // until a visitor plays the seller, the seller answers
      const reply = REPLIES[Math.min(st.said++, REPLIES.length - 1)];
      s.after(1100, () => { if (!st.typed) { st.auto = true; say('seller', reply); st.auto = false; } });
    }
  };

  s.on(s.root, 'click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.go) go(d.go);
    else if (d.ev) { const next = EVENTS[d.ev]; if (next !== st.ev) { st.chat = []; st.said = 0; } st.ev = next; st.qty = 1; go('event'); paintSeller(); }
    else if (d.kind) { st.kind = d.kind; st.shown = 3; paint(); }
    else if (d.q) { st.qty = Math.min(6, Math.max(1, st.qty + +d.q)); paint(true); }
    else if ('pay' in d) {
      const check = st.pay === 'open'; st.pay = check ? 'checking' : 'opening'; paint();
      s.after(900, () => {
        st.pay = check ? 'done' : 'open';
        if (check) { st.bought.unshift({ ev: st.ev, qty: st.qty, ref: Math.random().toString(36).slice(2, 10).toUpperCase() }); paintSeller(); s.root.dispatchEvent(new CustomEvent('burst', { bubbles: true })); }
        if (st.view === 'checkout') paint();
      });
    }
  });
  s.on(s.root, 'input', (e) => { if (e.target.type !== 'search') return; st.q = e.target.value; st.shown = 3; buyer.querySelector('[data-list]').innerHTML = list(); });
  s.on(s.root, 'submit', (e) => { e.preventDefault(); const box = e.target.querySelector('input'), text = box.value.trim(); if (!text) return; box.value = ''; say(e.target.closest('.ph').dataset.me, text); });
  paint(); paintSeller();
  return { destroy: s.destroy };
}
