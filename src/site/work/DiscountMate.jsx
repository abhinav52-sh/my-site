// Facts from the resume and the capstone reports.
import { WorkPage } from './WorkPage.jsx';

const File = () => <g><path d="M-46-58h64l28 28v88h-92z" className="s-part" /><path d="M18-58v28h28" className="s-line" /><path d="M-28-8h56M-28 12h56M-28 32h56" className="s-line" /></g>;
const Shop = () => <g><path d="M-52-10h104v62h-104z" className="s-part" /><path d="M-60-46h120l8 36h-136z" className="s-ink" /><path d="M-12 16h24v36h-24z" className="s-ink" /></g>;
const Store = () => <g><path d="M-52-38v76c0 28 104 28 104 0v-76z" className="s-part" /><ellipse cy="-38" rx="52" ry="19" className="s-ink" /><path d="M-52 0c0 26 104 26 104 0" className="s-line" /></g>;
const Site = () => <g><rect x="-74" y="-52" width="148" height="104" rx="10" className="s-ink" /><path d="M-54 22l30-22 26 12 50-36" className="s-lead" /><path d="M-54-32h46" className="s-lead" /></g>;
const Arrow = ({ x, y, to, down }) => <g transform={`translate(${x} ${y})${down ? ' rotate(90)' : ''}`}><path d={`M0 0H${to - 12}`} className="s-go" /><path d={`M${to} 0l-17-10v20z`} className="s-ink" /></g>;
const Label = ({ x, y, name, start }) => <text x={x} y={y} textAnchor={start ? 'start' : 'middle'} className="s-t s-t--ink"><tspan className={start ? 's-name' : undefined}>{name}</tspan></text>;

const ALT = 'Diagram. Before, the site read its products from a file. After, prices collected from the shops go into a MongoDB database, and the site reads them from there.';
const Wide = () => (
  <svg className="mine mine--wide" viewBox="0 0 1200 520" role="img" aria-label={ALT}>
    <Label x={0} y={130} start name="Before" />
    <g transform="translate(730 122)"><File /></g><Arrow x={800} y={122} to={210} /><g transform="translate(1110 122)"><Site /></g>
    <Label x={730} y={222} name="A file of products" /><Label x={1110} y={222} name="The site" />
    <path d="M0 264H1200" className="s-line" opacity="0.35" />
    <Label x={0} y={388} start name="After" />
    <g transform="translate(330 380)"><Shop /></g><Arrow x={416} y={380} to={236} /><g transform="translate(730 380)"><Store /></g><Arrow x={800} y={380} to={210} /><g transform="translate(1110 380)"><Site /></g>
    <Label x={330} y={480} name="Prices from the shops" /><Label x={730} y={480} name="MongoDB database" /><Label x={1110} y={480} name="The site" />
  </svg>
);
const Tall = () => (
  <svg className="mine mine--tall" viewBox="0 0 360 560" role="img" aria-label={ALT}>
    <Label x={0} y={18} start name="Before" /><Label x={196} y={18} start name="After" />
    <path d="M168 0V560" className="s-line" opacity="0.35" />
    <g transform="translate(70 262) scale(.8)"><File /></g><Label x={70} y={334} name="A file" />
    <Arrow x={70} y={352} to={66} down /><g transform="translate(70 472) scale(.8)"><Site /></g><Label x={70} y={540} name="The site" />
    <g transform="translate(270 84) scale(.8)"><Shop /></g><Label x={270} y={150} name="Shop prices" />
    <Arrow x={270} y={166} to={38} down /><g transform="translate(270 262) scale(.8)"><Store /></g><Label x={270} y={334} name="Database" />
    <Arrow x={270} y={352} to={66} down /><g transform="translate(270 472) scale(.8)"><Site /></g><Label x={270} y={540} name="The site" />
  </svg>
);

export default function DiscountMate() {
  return (
    <WorkPage
      id="discountmate"
      intro="A site that compares grocery prices between shops. It was my final-year team project: I led the five people building the web side, and wrote code alongside them."
      facts={[['Built with', 'React Native, Node.js, MongoDB, Swagger, GitHub']]}
    >
      <section className="sec sec--live" style={{ '--accent': 'var(--d-discountmate)' }}>
        <h2 className="h2">Drag a past price and the forecast follows</h2>
        <p className="lead">This is a small copy I made for this page, with made-up prices and a simple forecast. Fill the basket to see which shop is cheapest.</p>
        <div data-demo="discountmate" />
      </section>

      <section className="sec sec--band sec--mine">
        <h2 className="h2">The prices used to come from a file</h2>
        <figure className="fig">
          <Wide /><Tall />
          <figcaption>I connected the site to a database instead, so newly collected prices appear in it.</figcaption>
        </figure>
      </section>

      <section className="sec">
        <h2 className="h2">Leading the team</h2>
        <ul className="steps steps--lead">
          <li><b>I cleared the queue</b>More than 20 code changes from the trimester before were still waiting for review. I reviewed them, fixed the conflicts and merged them, so we could start clean.</li>
          <li><b>I ran the weekly meeting</b>We planned the work together, and I matched tasks to what each person was good at.</li>
          <li><b>I showed people how</b>I recorded a video guide to building the app, and helped newer developers one on one.</li>
        </ul>
      </section>

      <section className="sec">
        <h2 className="h2">What I built</h2>
        <dl className="big">
          <div><dt>Screens.</dt><dd>The dashboard, price forecasting, product pages, and categories split into pages.</dd></div>
          <div><dt>Notifications.</dt><dd>Small messages in the app that confirm what you did, such as adding to the basket.</dd></div>
          <div><dt>A tidier server.</dt><dd>I helped split one large file into parts, and documented it with Swagger so other teams could use it.</dd></div>
        </dl>
      </section>
    </WorkPage>
  );
}
