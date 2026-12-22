// Facts from the project files and the resume.
import { WorkPage } from './WorkPage.jsx';

// The robot from the side, standing on 0,0 (about 330 wide, 250 tall).
const Robot = () => (
  <g>
    <path d="M118-124V-236" className="s-lead s-lead--ink" /><circle cx="118" cy="-240" r="7" className="s-ink" />
    <path d="M-104-122v-34M-122-156h36" className="s-mast" />
    <rect x="-134" y="-206" width="60" height="48" rx="8" className="s-ink" />
    <circle cx="-132" cy="-182" r="15" className="s-part" /><circle cx="-135" cy="-182" r="7" className="s-ink" />
    <rect x="-150" y="-124" width="300" height="76" rx="8" className="s-ink" />
    <path d="M-20-48h40v16h-40z" className="s-part" />
    {[-98, 98].map((x) => (
      <g key={x} transform={`translate(${x} -52)`}>
        <circle r="54" className="s-ink" /><circle r="42" className="s-shell" /><circle r="32" className="s-ink" />
        {[0, 72, 144, 216, 288].map((a) => <circle key={a} r="7" cx="20" transform={`rotate(${a})`} className="s-shell" />)}
      </g>
    ))}
  </g>
);

const Remote = () => (
  <g>
    <rect x="-84" y="-52" width="168" height="104" rx="14" className="s-ink" />
    {[-44, 44].map((x) => <g key={x}><circle cx={x} cy="0" r="27" className="s-shell" /><circle cx={x} cy="0" r="16" className="s-part" /></g>)}
    <path d="M58-52v-42" className="s-mast" />
  </g>
);

// Its screen shows what the camera sees: the ground, and one thing found.
const Centre = () => (
  <g>
    <path d="M-12 58h24v26h-24zM-46 80h92v8h-92z" className="s-ink" />
    <rect x="-90" y="-58" width="180" height="116" rx="10" className="s-ink" />
    <path d="M-76 18h152M-76 32h152M-40-2-76 44M40-2 76 44" className="s-lead" opacity="0.55" />
    <ellipse cx="14" cy="22" rx="20" ry="8" className="s-part" /><rect x="-16" y="0" width="60" height="42" rx="4" className="s-lead" />
  </g>
);

const Waves = ({ x, y, turn, n = 3 }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`} className="s-wave s-wave--ink">
    {Array.from({ length: n }, (_, i) => { const r = 20 + i * 26; return <path key={i} d={`M${-r * 0.6} ${-r * 0.8}A${r} ${r} 0 0 1 ${r * 0.6} ${-r * 0.8}`} />; })}
  </g>
);

const Find = () => (
  <g>
    <path d="M-20-134-74-22M20-134 74-22" className="s-lead" strokeDasharray="3 11" />
    <ellipse rx="66" ry="17" className="s-part" /><ellipse cy="-9" rx="34" ry="10" className="s-part" />
  </g>
);

const Label = ({ x, y, mid, name, part }) => (
  <text x={x} y={y} textAnchor={mid ? 'middle' : 'start'} className="s-t s-t--ink">
    <tspan className="s-name">{name}</tspan>{part && <tspan x={x} dy="1.35em">{part}</tspan>}
  </text>
);

const ALT = 'Diagram. A handheld remote sends commands to the robot by radio. The robot sends video to a control centre on a Raspberry Pi. A sensor under the robot finds metal in the ground.';

const Wide = () => (
  <svg className="mine mine--wide" viewBox="0 0 1200 620" role="img" aria-label={ALT}>
    <path d="M-1000 400H2200V620H-1000z" className="s-earth" />
    <g transform="translate(600 400)"><Robot /></g>
    <g transform="translate(150 250)"><Remote /></g><Waves x={262} y={222} turn={90} />
    <g transform="translate(1050 244)"><Centre /></g><Waves x={846} y={222} turn={90} />
    <Label x={150} y={106} mid name="Remote" part="two joysticks, by radio" />
    <Label x={1050} y={106} mid name="Control centre" part="Raspberry Pi" />
    <Label x={470} y={136} mid name="Camera" part="turns and tilts" />
    <g transform="translate(600 516)"><Find /></g>
    <Label x={706} y={510} name="Buried metal" part="found by a sensor underneath" />
  </svg>
);

const Tall = () => (
  <svg className="mine mine--tall" viewBox="0 0 360 700" role="img" aria-label={ALT}>
    <path d="M-60 520H420V700H-60z" className="s-earth" />
    <g transform="translate(78 122) scale(.72)"><Remote /></g><g transform="translate(276 118) scale(.76)"><Centre /></g>
    <Label x={78} y={24} mid name="Remote" part="by radio" />
    <Label x={276} y={24} mid name="Control centre" part="Raspberry Pi" />
    <Waves x={110} y={186} turn={160} n={2} /><Waves x={236} y={262} turn={20} n={2} />
    <g transform="translate(180 520) scale(.84)"><Robot /></g>
    <g transform="translate(180 616) scale(.8)"><Find /></g>
    <Label x={180} y={664} mid name="Buried metal" part="found by a sensor" />
  </svg>
);

const PARTS = [
  ['robot-whole', 'The robot,', 'a metal box on four wheels. The camera sits on two small motors, so it can look around.'],
  ['robot-inside', 'Under the lid,', 'an Arduino runs the motors and listens to the radio.'],
  ['robot-remote', 'The remote,', 'which we made ourselves, with two joysticks.'],
];

export default function PatrolRobot() {
  return (
    <WorkPage
      id="robot"
      intro="A small robot that patrols, streams video and finds buried metal. I built it with a team at university, along with its remote and control centre."
      facts={[['Built with', 'Arduino, Raspberry Pi, ESP32 camera, inductive metal sensor, 433 MHz radio']]}
    >
      <section className="sec">
        <h2 className="h2">One small robot for three jobs</h2>
        <p className="lead">Watching an area, patrolling it and searching it for metal can each take a separate, heavy machine. We wanted all three in one robot that is easy to drive.</p>
      </section>

      <section className="sec sec--band sec--mine">
        <h2 className="h2">You steer, it watches and searches</h2>
        <figure className="fig">
          <Wide /><Tall />
          <figcaption>A drawing, not to scale. The control centre used computer vision to spot mock landmines in our tests.</figcaption>
        </figure>
      </section>

      <section className="sec">
        <h2 className="h2">The real thing</h2>
        <div className="parts">
          {PARTS.map(([img, name, does]) => (
            <figure key={img}>
              <img src={`/img/${img}.webp`} width="720" height="540" alt="" loading="lazy" decoding="async" />
              <figcaption><b>{name}</b> {does}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="sec sec--live" style={{ '--accent': 'var(--d-robot)' }}>
        <h2 className="h2">Drive it yourself</h2>
        <p className="lead">The remote sends one word at a time, such as forward or left. When the words stop arriving, the robot stops too. This is a small copy, with four pieces of metal hidden in a made-up field.</p>
        <div data-demo="robot" />
      </section>

      <section className="sec">
        <h2 className="h2">The hard part was remembering the way</h2>
        <div className="read">
          <p>To repeat a path, the robot saves each command to an SD card while you drive, then reads them back in order.</p>
          <p>We also tried to guide it by GPS. It was never accurate enough, because the robot needed a compass to know which way it was facing, and we found the two hard to combine.</p>
        </div>
      </section>
    </WorkPage>
  );
}
