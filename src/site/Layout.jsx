import { ME } from './content.js';
import { Glyph } from './art.jsx';

export const Resume = ({ className = 'btn btn--main', children = 'Resume' }) => (
  <a className={className} href="/resume.pdf" data-track="resume"><Glyph name="file" />{children}</a>
);

export const Layout = ({ home, children }) => {
  const at = home ? '' : '/';
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <a className="top__name" href={home ? '#main' : '/'}>Abhinav Sharma</a>
        <nav className="top__nav" aria-label="Main">
          <a href={`${at}#work`}>Work</a>
          <a href={`${at}#about`}>Skills</a>
          <a href={`${at}#contact`}>Contact</a>
        </nav>
        <button type="button" className="top__theme" data-theme-toggle aria-label="Switch between dark and light">
          <Glyph name="contrast" />
        </button>
        <Resume className="btn btn--main top__resume" />
      </header>
      <main id="main" tabIndex={-1}>{children}</main>
      <Contact home={home} />
    </>
  );
};

const Contact = ({ home }) => (
  <footer className={home ? 'contact contact--home' : 'contact'} id="contact" data-shape={home ? 'hello' : undefined}>
    <h2 className={home ? 'sr' : 'contact__h'}>Say hello</h2>
    <p className="contact__mail">
      <a href={`mailto:${ME.email}`} data-track="email">{ME.email.split('@')[0]}<wbr />@{ME.email.split('@')[1]}</a>
    </p>
    <ul className="contact__links">
      <li><button type="button" className="textlink" data-copy={ME.email}>Copy the address</button></li>
      <li><a className="textlink" href={ME.linkedin} rel="noopener" data-track="linkedin">LinkedIn</a></li>
      <li><a className="textlink" href={ME.github} rel="noopener" data-track="github">GitHub</a></li>
      <li><a className="textlink" href={ME.phoneHref}>{ME.phone}</a></li>
      <li><a className="textlink" href="/resume.pdf" data-track="resume">Resume (PDF)</a></li>
    </ul>
    <p className="contact__place">{ME.location}</p>
  </footer>
);
