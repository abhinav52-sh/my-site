// Facts from the resume. Never the company's code or its app's name.
import { WorkPage } from './WorkPage.jsx';

// Who says what to whom, top to bottom. `to` and `from` are columns.
const TALK = [
  [0, 1, 'Two tickets, please', 'Two tickets'],
  [1, 2, 'Make a payment page', 'New payment'],
  [0, 2, 'Pays on that page'],
  [0, 1, 'I have paid'],
  [1, 2, 'Is that true?'],
  [2, 1, 'Yes, paid'],
  [1, 0, 'Here are your tickets', 'Your tickets'],
];
const Talk = ({ kind, w, xs, top, gap, names }) => (
  <svg className={`mine mine--${kind}`} viewBox={`0 0 ${w} ${top + gap * TALK.length + 24}`} role="img" aria-label="Diagram. The app asks the server for tickets, and the server asks the payment company for a payment page. The buyer pays there. The app says it has been paid, the server checks with the payment company, and only then are the tickets booked.">
    {xs.map((x, i) => (
      <g key={x}>
        <path d={`M${x} ${top - 6}V${top + gap * TALK.length}`} className="s-line" />
        <text x={x} y={top - 24} textAnchor="middle" className="s-t s-t--ink"><tspan className="s-name">{names[i]}</tspan></text>
      </g>
    ))}
    {TALK.map(([from, to, words, short], i) => {
      const a = xs[from], b = xs[to], y = top + gap * (i + 0.78), d = Math.sign(b - a), strong = i === 4 || i === 5;
      return (
        <g key={words}>
          <path d={`M${a + d * 11} ${y}H${b - d * 16}`} className={strong ? 's-go s-go--strong' : 's-go'} />
          <path d={`M${b - d * 9} ${y}l${-d * 15}-9v18z`} className="s-ink" /><circle cx={a} cy={y} r="7" className="s-ink" />
          <text x={(a + b) / 2} y={y - 13} textAnchor="middle" className="s-t s-t--ink s-say">{(kind === 'tall' && short) || words}</text>
        </g>
      );
    })}
  </svg>
);

export default function TicketApp() {
  return (
    <WorkPage
      id="tickets"
      intro="As an intern I helped build a phone app for buying and selling event tickets, from the first screen to live chat between buyer and seller."
      facts={[['Built with', 'React Native, Expo, TypeScript, Supabase, PayMongo']]}
    >
      <section className="sec sec--live" style={{ '--accent': 'var(--d-tickets)' }}>
        <h2 className="h2">Buy a ticket, then ask the seller something</h2>
        <p className="lead">This is a small copy I made for this page, with made-up events. The seller answers, and on a wide screen you can use their phone too.</p>
        <div data-demo="tickets" data-phones="2" />
      </section>

      <section className="sec sec--band sec--mine">
        <h2 className="h2">The app never takes its own word for a payment</h2>
        <figure className="fig">
          <Talk kind="wide" w={1200} xs={[150, 600, 1050]} top={70} gap={74} names={['The app', 'Our server', 'Payment company']} />
          <Talk kind="tall" w={360} xs={[40, 180, 312]} top={56} gap={66} names={['App', 'Server', 'Payment']} />
          <figcaption>The server checks with the payment company before anything is booked. The secret payment key stays on the server, never on a phone.</figcaption>
        </figure>
      </section>

      <section className="sec">
        <h2 className="h2">The details I worked on</h2>
        <dl className="big">
          <div><dt>One chat for each ticket.</dt><dd>A buyer who asks twice returns to the same conversation. The database itself refuses a second one.</dd></div>
          <div><dt>Messages that feel instant.</dt><dd>Yours shows the moment you send it, and theirs arrives without refreshing.</dd></div>
          <div><dt>A quicker start.</dt><dd>The first events load behind the opening screen. The rest arrive as you scroll.</dd></div>
          <div><dt>Getting back in.</dt><dd>I wrote sign-up, login and Apple sign-in for both kinds of phone, and a password email that opens the right screen in the app.</dd></div>
        </dl>
      </section>
    </WorkPage>
  );
}
