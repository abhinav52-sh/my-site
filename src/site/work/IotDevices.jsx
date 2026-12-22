// Facts from the resume.
import { WorkPage } from './WorkPage.jsx';

export default function IotDevices() {
  return (
    <WorkPage
      id="iot"
      title="A dataset of 3,999 devices, with a source for every field"
      intro="I spent six months building a dataset of internet-connected (IoT) devices for the home, and two ways to rate how risky each one is."
      facts={[['Supervisor', 'Naeem Syed'], ['Built with', 'Python, local and hosted language models, OWL ontology']]}
    >
      <section className="sec sec--live" style={{ '--accent': 'var(--d-iot)' }}>
        <h2 className="h2">Every field records where it came from</h2>
        <p className="lead">Language models pull device details from app listings, Android apps and other public sources. The source is stored with each field, so any detail can be followed back.</p>
        <div data-demo="iot" />
      </section>

      <section className="sec sec--band">
        <h2 className="h2">The dataset holds 3,999 devices</h2>
        <figure className="fig">
          {/* 93 x 43 = 3,999 */}
          <svg className="alldots" viewBox="0 0 930 430" role="img" aria-label="3,999 dots, one for each device">
            <defs><pattern id="dot" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="3.200" /></pattern></defs>
            <rect width="930" height="430" fill="url(#dot)" />
          </svg>
          <figcaption>One dot for each device.</figcaption>
        </figure>
      </section>

      <section className="sec">
        <h2 className="h2">I developed two ways to rate risk</h2>
        <dl className="big">
          <div><dt>Against a standard.</dt><dd>One is based on ETSI EN 303 645, a security standard for home IoT devices.</dd></div>
          <div><dt>Against known attacks.</dt><dd>The other links devices to attack techniques listed in MITRE ATT&amp;CK and to published vulnerabilities.</dd></div>
        </dl>
        <p className="read">I had started comparing the two when the role ended. Devices and ratings are stored in an ontology, a database of linked facts, so every rating can be traced back to its evidence.</p>
      </section>
    </WorkPage>
  );
}
