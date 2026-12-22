// Facts from the Instructables article and the resume.
import { WorkPage } from './WorkPage.jsx';

// The helmet, drawn around 0,0 (about 420 wide, 290 tall).
const Helmet = () => (
  <g>
    <path d="M-128 84h256v22a14 14 0 0 1-14 14h-228a14 14 0 0 1-14-14z" className="s-strap" />
    <path d="M-170 66a170 170 0 0 1 340 0z" className="s-shell" />
    <path d="M-26-101a170 170 0 0 1 52 0V66h-52z" className="s-ridge" />
    <rect x="-206" y="62" width="412" height="26" rx="13" className="s-shell" />
    <rect x="-206" y="62" width="412" height="26" rx="13" className="s-brim" />
    {[-106, 106].map((x) => (
      <g key={x} transform={`translate(${x} 10)`}>
        <circle r="30" className="s-part" />
        <path d="M-14-14h28M-20 0h40M-14 14h28M-14-14v28M0-20v40M14-14v28" className="s-mesh" />
      </g>
    ))}
    <rect x="-24" y="-138" width="48" height="36" rx="6" className="s-part" />
    <path d="M0-138v-44" className="s-aerial" />
    <rect x="-24" y="82" width="48" height="44" rx="6" className="s-part" />
    <path d="M0 116c-20-13-13-24-6-24 4 0 6 4 6 4s2-4 6-4c7 0 14 11-6 24z" className="s-heart" />
  </g>
);

const Waves = ({ x, y, n, step }) => (
  <g className="s-wave">
    {Array.from({ length: n }, (_, i) => {
      const r = 26 + i * step;
      return <path key={i} d={`M${x - r * 0.62} ${y - r * 0.78}A${r} ${r} 0 0 1 ${x + r * 0.62} ${y - r * 0.78}`} />;
    })}
  </g>
);

const Screen = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M78 112h24v26H78zM44 134h92v8H44z" className="s-ink" />
    <rect width="180" height="116" rx="10" className="s-ink" />
    <path d="M90 22 132 92H48z" className="s-alert" />
    <path d="M86 46h8l-1.500 24h-5zM86 75h8v8h-8z" className="s-ink" />
  </g>
);

const Label = ({ x, y, end, mid, name, part, dark }) => (
  <text x={x} y={y} textAnchor={end ? 'end' : mid ? 'middle' : 'start'} className={dark ? 's-t s-t--ink' : 's-t'}>
    <tspan className="s-name">{name}</tspan><tspan x={x} dy="1.35em">{part}</tspan>
  </text>
);

const ALT = 'Diagram. In a mine, a helmet carries an MQ4 methane sensor, an MQ9 carbon monoxide sensor, a MAX30102 heart-rate sensor and an SX1278 LoRa radio. The radio sends the readings to a dashboard at the surface, which shows hazard alerts.';

const Wide = () => (
  <svg className="mine mine--wide" viewBox="0 0 1200 760" role="img" aria-label={ALT}>
    <path d="M-1000 172H2200V760H-1000z" className="s-earth" />
    <path d="M-1000 250C-500 210-100 280 300 246S900 214 1300 252 1900 220 2200 250V330C1900 300 1600 340 1300 326S700 300 300 328-600 300-1000 330z" className="s-seam" />
    <path d="M60 760V520C60 420 190 372 600 372S1140 420 1140 520V760z" className="s-ink" />
    <path d="M600 172V60" className="s-mast" /><circle cx="600" cy="56" r="10" className="s-ink" />
    <Screen x={640} y={30} />
    <Label x={844} y={76} dark name="Surface dashboard" part="shows hazard alerts" />
    <Waves x={600} y={426} n={5} step={42} />
    <g transform="translate(600 576)"><Helmet /></g>
    <path d="M330 586H438M870 586H762M600 704V726H628M718 456H630" className="s-lead" />
    <path d="M438 586H464M762 586H736" className="s-lead s-lead--ink" />
    <Label x={316} y={580} end name="Methane" part="MQ4 sensor" />
    <Label x={884} y={580} name="Carbon monoxide" part="MQ9 sensor" />
    <Label x={640} y={734} name="Heart rate, MAX30102 sensor" />
    <Label x={732} y={456} name="Long-range radio" part="SX1278 LoRa module" />
  </svg>
);

const Tall = () => (
  <svg className="mine mine--tall" viewBox="0 0 360 760" role="img" aria-label={ALT}>
    <path d="M-60 184H420V760H-60z" className="s-earth" />
    <path d="M-60 236C40 216 120 252 200 234S340 222 420 240V300C340 284 260 306 180 292S20 286-60 304z" className="s-seam" />
    <path d="M-60 760V400C20 352 100 340 180 340S340 352 420 400V760z" className="s-ink" />
    <path d="M60 184V74" className="s-mast" /><circle cx="60" cy="70" r="9" className="s-ink" />
    <Screen x={92} y={42} />
    <Label x={92} y={8} dark name="Surface dashboard" part="shows hazard alerts" />
    <Waves x={180} y={392} n={4} step={42} />
    <g transform="translate(180 506) scale(.76)"><Helmet /></g>
    <path d="M99.500 573V622M260.500 573V622M180 604V690M216 415H200" className="s-lead" />
    <path d="M99.500 537V573M260.500 537V573" className="s-lead s-lead--ink" />
    <Label x={222} y={404} name="Radio" part="SX1278 LoRa" />
    <Label x={16} y={644} name="Methane" part="MQ4" />
    <Label x={344} y={644} end name="Carbon monoxide" part="MQ9" />
    <Label x={180} y={712} mid name="Heart rate" part="MAX30102" />
  </svg>
);

const PARTS = [
  ['helmet', 'The helmet,', 'a yellow hard hat with the wiring at the back.'],
  ['part-gas', 'Two gas sensors', 'check the air for methane and carbon monoxide.'],
  ['part-pulse', 'A pulse sensor', 'keeps track of the worker as well as the air.'],
  ['part-board', 'An Arduino Nano 33 IoT', 'reads the sensors.'],
  ['part-radio', 'A LoRa radio', 'sends the readings up. LoRa is short for long range.'],
];

export default function MiningHelmet() {
  return (
    <WorkPage
      id="helmet"
      title="Smart mining helmet"
      intro="I led a team of three that built a helmet for coal mine workers. It senses dangerous gas and the wearer’s heart rate, and radios the readings to a dashboard at the surface."
      facts={[['Built with', 'Arduino, two SX1278 LoRa radios, MQ4, MQ9 and MAX30102 sensors, React, Firebase']]}
    >
      <section className="sec">
        <h2 className="h2">The air in a coal mine can become toxic</h2>
        <p className="lead">The sensors sit in the helmet, so the readings come from where the wearer is. The people at the surface see them and can respond quickly in an emergency.</p>
      </section>

      <section className="sec sec--band sec--mine">
        <h2 className="h2">Three sensors and a radio, all in the helmet</h2>
        <figure className="fig">
          <Wide /><Tall />
          <figcaption>A drawing, not to scale. Where each part sits is illustrative.</figcaption>
        </figure>
      </section>

      <section className="sec">
        <h2 className="h2">The real parts</h2>
        <div className="parts">
          {PARTS.map(([img, name, does]) => (
            <figure key={img}>
              <img src={`/img/${img}.webp`} width="720" height="540" alt="" loading="lazy" decoding="async" />
              <figcaption><b>{name}</b> {does}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="sec sec--live" style={{ '--accent': 'var(--d-helmet)' }}>
        <h2 className="h2">A new helmet gets its own card</h2>
        <p className="lead">The dashboard at the surface was a React app reading from Firebase. It made a card for a helmet as soon as its first reading arrived. This is a small copy with made-up readings.</p>
        <div data-demo="helmet" />
        <p className="read">We designed it for LoRaWAN, a way to link many LoRa devices into one network, and built the dashboard to connect with several helmets at once. The prototype has two LoRa radios. <a className="textlink" href="https://www.instructables.com/LoRaWAN-Based-Smart-Helmet-for-Coal-Mine-Workers/" rel="noopener" data-track="instructables">Read my build article on Instructables</a></p>
      </section>
    </WorkPage>
  );
}
