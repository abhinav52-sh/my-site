const GLYPH = {
  file: <path d="M4 1.500h5.500L13 5v9.500H4zM9 1.500V5.500h4M6.500 9h4M6.500 11.500h4" />,
  mail: <path d="M1.500 3.500h13v9h-13zM1.500 4l6.500 5 6.500-5" />,
  contrast: <><circle cx="8" cy="8" r="6" /><path d="M8 2a6 6 0 0 1 0 12z" fill="currentColor" /></>,
  arrow: <path d="M2.500 8h11M9 3.500 13.500 8 9 12.500" />,
};
export const Glyph = ({ name }) => (
  <svg className="glyph" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{GLYPH[name]}</svg>
);
