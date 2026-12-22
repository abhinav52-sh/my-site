import { WORK } from '../content.js';
import { Glyph } from '../art.jsx';

// One layout for the longer project pages: a plain opening, then the reading
// column that figures may break out of.
export const WorkPage = ({ id, title, intro, facts, children }) => {
  const paged = WORK.filter((w) => w.href);
  const work = paged.find((w) => w.id === id);
  const next = paged[(paged.indexOf(work) + 1) % paged.length];
  return (
    <article className="wp" style={{ '--c': `var(--c-${id})` }}>
      <header className="wp__head">
        <h1 className="wp__h">{title || work.title}</h1>
        <div className="wp__intro">
          <p className="lead">{intro}</p>
          <dl className="wp__facts">
            <div><dt>What</dt><dd>{work.meta}</dd></div>
            {facts?.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </div>
      </header>
      <div className="wp__body">{children}</div>
      <nav className="wp__next" aria-label="More work" style={{ '--c': `var(--c-${next.id})` }}>
        <a href={next.href}><span>Next</span><strong>{next.title}</strong><Glyph name="arrow" /></a>
      </nav>
    </article>
  );
};
