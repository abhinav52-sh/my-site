import { ME, WORK, SKILLS, EDUCATION } from './content.js';
import { Resume } from './Layout.jsx';
import { Glyph } from './art.jsx';

const Demo = ({ id, ...rest }) => <div className="play" data-demo={id} {...rest} />;
// Where each recreation sits. [data-frame] is the box the dots fill; what is
// inside [data-rig] turns in 3D together with them (field.js).
const STAGE = {
  tickets: <div className="rig rig--phones" data-frame data-rig><Demo id="tickets" data-phones="2" /></div>,
  discountmate: <div className="rig rig--laptop" data-frame><div className="rig__screen" data-rig><Demo id="discountmate" /></div></div>,
  iot: <><div className="blob blob--iot" data-frame /><Demo id="iot" /></>,
  thesis: <><div className="blob blob--thesis" data-frame /><Demo id="thesis" /></>,
  helmet: <><div className="blob blob--helmet" data-frame /><Demo id="helmet" /></>,
  robot: <><div className="blob blob--robot" data-frame /><Demo id="robot" data-field="" /></>,
};

const Scene = ({ work }) => (
  <article className={`scene scene--${work.id}`} id={work.id} data-shape={work.id} style={{ '--accent': `var(--d-${work.id})` }} aria-labelledby={`${work.id}-h`}>
    <div className="scene__text">
      <h2 className="scene__h" id={`${work.id}-h`}>{work.title}</h2>
      <p className="scene__line">{work.line}</p>
      <p className="scene__meta">{work.meta}</p>
      <p className="scene__try">{work.tryIt}</p>
      {work.href && <a className="btn" href={work.href}>{work.link}</a>}
      {work.photo && (
        <figure className="scene__photo">
          <img src={`/img/${work.photo}.webp`} width="440" height="300" alt="" loading="lazy" decoding="async" />
          <figcaption>The real one</figcaption>
        </figure>
      )}
    </div>
    <div className="scene__stage">{STAGE[work.id]}</div>
  </article>
);

export default function Home() {
  return (
    <>
      <canvas className="dots" data-dots aria-hidden="true" />
      <section className="scene scene--hero" data-shape="portrait" data-side="1">
        <div className="scene__text">
          <h1 className="hero__name">Abhinav Sharma</h1>
          <p className="hero__say">Software engineering graduate. I build mobile apps, web platforms and data pipelines.</p>
          <div className="hero__act">
            <Resume />
            <a className="btn" href={`mailto:${ME.email}`} data-track="email"><Glyph name="mail" />Email me</a>
            <button className="btn" type="button" data-vr hidden>Step inside in VR</button>
          </div>
          <p className="hero__looking">Open to graduate and junior roles. Melbourne, full work rights.</p>
          <p className="hero__hint">Scroll down. The projects below work, with made-up sample data.</p>
        </div>
      </section>

      <section id="work" aria-label="Work">
        {WORK.map((w) => <Scene key={w.id} work={w} />)}
      </section>

      <section className="about" id="about" data-shape="rest" data-alpha="0.1" aria-labelledby="about-h">
        <img className="about__face" src="/img/portrait.webp" width="512" height="512" alt="Abhinav Sharma" loading="lazy" decoding="async" />
        <div>
          <h2 className="h2" id="about-h">What I bring</h2>
          <p className="about__deg"><b>{EDUCATION.degree}</b>, {EDUCATION.org}, {EDUCATION.date}. {EDUCATION.wam}.</p>
          <dl className="skills">
            {SKILLS.map((group) => (
              <div key={group.label}><dt>{group.label}</dt><dd>{group.items.join(', ')}</dd></div>
            ))}
          </dl>
          <p className="about__fun">For fun, I also made <a className="textlink" href="/game/">a driving game</a> and <a className="textlink" href="/os/">a desktop in the browser</a>.</p>
        </div>
      </section>
    </>
  );
}
