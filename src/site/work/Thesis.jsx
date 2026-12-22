// Every figure here is from the final thesis (25 May 2026), chapters 3 and 5 to 9.
import { WorkPage } from './WorkPage.jsx';
import { LiveTraining } from '../LiveTraining.jsx';

const METHODS = [
  { name: 'Average the whole model', tag: 'FedAvg', value: 0.7894 },
  { name: 'Average the whole model, but limit how far each client drifts', tag: 'FedProx', value: 0.9553 },
  { name: 'Average the shared part, keep the final layers local', tag: 'FedPer', value: 0.9657, best: true },
];

const Marks = ({ n }) => (
  <div className="marks" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} />)}</div>
);

const Client = ({ side, name, data, rows }) => (
  <div className={`fed__client fed__client--${side}`}>
    <h3>{name}</h3>
    <ul>
      <li>
        <svg viewBox="0 0 48 36" aria-hidden="true">{rows.map((w, i) => <rect key={i} y={i * 9.500} width={w} height="6" rx="1.500" />)}</svg>
        <span><b>{data}</b> stay here</span>
      </li>
      <li>
        <svg viewBox="0 0 48 36" aria-hidden="true"><path d="M0 2h12v32H0zM18 8h12v20H18zM36 13h12v10H36z" /></svg>
        <span><b>Final layers</b> stay here</span>
      </li>
    </ul>
    <p className="fed__strip"><b>Shared part of the model</b></p>
  </div>
);

const Table = ({ title, note, head, rows }) => (
  <div className="eng__block">
    <h3>{title}</h3>
    <table>
      <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>
        {rows.map(([first, ...rest]) => (
          <tr key={first}><th scope="row">{first}</th>{rest.map((c, i) => <td key={i}>{c}</td>)}</tr>
        ))}
      </tbody>
    </table>
    {note && <p>{note}</p>}
  </div>
);

export default function Thesis() {
  return (
    <WorkPage
      id="thesis"
      title="Threat detection without pooling data"
      intro="I built a model that detects threats in network traffic and computer logs, trained by separate clients that never hand over their raw data. This page covers what worked, and two mistakes I had to fix."
      facts={[['Supervisor', 'Kallol K. Karmakar'], ['Built with', 'Python, TensorFlow, Flower, SHAP']]}
    >
      <section className="sec sec--band sec--live">
        <div>
          <h2 className="h2">Watch the idea train, on your device</h2>
          <p className="read">Two small models are learning right now from made-up points. Dark dots are threats, and the dark area is where each model says “threat”. The two clients disagree about what a threat looks like, so one shared answer cannot suit both.</p>
        </div>
        <LiveTraining />
      </section>

      <section className="sec">
        <h2 className="h2">The best evidence is split between organisations that cannot pool it</h2>
        <div className="sec__pair">
          <p className="lead">Some attackers get into a network and stay hidden for months. They are detected most reliably when network traffic and the logs from each computer are looked at together.</p>
          <p className="read">The organisations that hold each kind of data are typically prohibited by regulation from combining it. My thesis asks whether one model can learn from both while the data stays where it is.</p>
        </div>
      </section>

      <section className="sec">
        <div className="sec__head">
          <h2 className="h2">Clients share part of the model, never their data</h2>
          <div className="read">
            <p>In my hardest test, one client has only network records and the other has only computer logs. Each trains a copy of the model on its own data and sends the shared part to a server. The server averages the two and sends the result back.</p>
            <p>The final layers, which decide whether a record is a threat, stay with each client. This method is called FedPer, short for personalised federated learning.</p>
          </div>
        </div>
        <figure className="fig">
          <div className="fed">
            <Client side="a" name="Client 1" data="Network records" rows={[48, 34, 42, 26]} />
            <div className="fed__server"><p className="fed__strip"><b>Server averages both</b></p></div>
            <Client side="b" name="Client 2" data="Computer logs" rows={[30, 48, 22, 40]} />
          </div>
          <figcaption>Only the coloured strip crosses between them, in both directions, once per round.</figcaption>
        </figure>
      </section>

      <section className="sec">
        <div className="sec__head">
          <h2 className="h2">Keeping the final layers local scored highest</h2>
          <p className="read">I compared three ways of combining the two clients, using the same model and the same data, after five rounds of sharing.</p>
        </div>
        <figure className="fig">
          <ol className="bars">
            {METHODS.map((m) => (
              <li key={m.tag} className={m.best ? 'is-best' : undefined}>
                <p>{m.name} <span>({m.tag})</span></p>
                <div className="bars__track"><div style={{ width: `${m.value * 100}%` }}><b>{m.value.toFixed(4)}</b></div></div>
              </li>
            ))}
          </ol>
          <div className="bars__axis" aria-hidden="true"><span>0</span><span>0.5</span><span>1, perfect</span></div>
          <figcaption>The score is AUPRC. It says how well a model catches threats without raising false alarms, across every possible alarm threshold.</figcaption>
        </figure>
        <div className="read">
          <p>That is 17.6 percentage points better than plain averaging, which blends two sets of final layers that learned from completely different data.</p>
          <p>It is also the most cautious of the three. At the standard setting it raised the fewest false alarms, but it caught 77% of the threats, against 94% for FedProx.</p>
        </div>
      </section>

      <section className="sec">
        <div className="sec__head">
          <h2 className="h2">On newer malware it raised no false alarms, but missed some</h2>
          <div className="read">
            <p>I tested the model on recordings of malware it had never seen, mixed with an equal number of harmless records from my original test data. It flagged none of the harmless ones. It caught 62% of Lumma Stealer, recorded in December 2025, and 47% of Latrodectus, from 2024.</p>
            <p>Then I retrained only the local final layers on confirmed examples. No data had to be shared.</p>
          </div>
        </div>
        <figure className="fig">
          <ol className="bars">
            <li><p>Latrodectus caught, before</p><div className="bars__track"><div style={{ width: '46.8%' }}><b>47%</b></div></div></li>
            <li className="is-best"><p>Latrodectus caught, after retraining the final layers</p><div className="bars__track"><div style={{ width: '83.2%' }}><b>83%</b></div></div></li>
          </ol>
          <figcaption>The cost was some false alarms: 3.4% of harmless records, up from none.</figcaption>
        </figure>
      </section>

      <section className="sec sec--side">
        <div>
          <h2 className="h2">An early model scored 99.90% while ignoring the network data</h2>
          <div className="read">
            <p>I checked it with SHAP, a tool that measures how much each input counts towards an answer. All 58 numerical network features had almost no influence. The model was deciding from the log text.</p>
            <p>The cause was my data: every network record in that file was malicious, so the model never had to learn what an attack looks like.</p>
          </div>
        </div>
        <figure className="fig shap">
          <p>Log text</p>
          <div className="shap__text" aria-hidden="true" />
          <p>58 network features</p>
          <Marks n={58} />
          <figcaption>Coloured inputs drove the early model’s answers. The dull squares had almost no influence.</figcaption>
        </figure>
        <div className="sec__full">
          <h3 className="sub">What I changed</h3>
          <ol className="steps">
            <li><b>Better data.</b> I switched to a file with both harmless and malicious traffic, and balanced them equally.</li>
            <li><b>Equal weight.</b> I put the network and log halves of the model on the same scale and added them together, so neither drowns out the other.</li>
            <li><b>Conflicting examples.</b> I added 40,000 training examples where one source looks safe and the other malicious, so the model has to check both.</li>
          </ol>
          <p className="read">When I ran SHAP again, the network side counted. The strongest signals came from how the connections behaved, such as how many were being opened.</p>
        </div>
      </section>

      <section className="sec sec--band">
        <div className="sec__head">
          <h2 className="h2">I was testing on data the model had already seen</h2>
          <div className="read">
            <p>One dataset has only about 1,100 different malicious records, so I copied them up to 50,000 to balance it. I made the copies first and split the data into training and test sets afterwards. Copies of the same record landed on both sides, which inflated the scores.</p>
          </div>
        </div>
        <figure className="fig split">
          <div className="split__row">
            <h3>Before: copy, then split</h3>
            <div className="split__set"><p><b>About 36 copies</b> in training</p><Marks n={36} /></div>
            <div className="split__set"><p><b>About 9 copies</b> in the test</p><Marks n={9} /></div>
          </div>
          <div className="split__row">
            <h3>After: split, then copy</h3>
            <div className="split__set"><p><b>All copies</b> in training</p><Marks n={45} /></div>
            <div className="split__set"><p><b>None</b> in the test</p><Marks n={0} /></div>
          </div>
          <figcaption>Every square is the same network record. The number of copies in the “after” drawing is illustrative.</figcaption>
        </figure>
        <p className="read">Now each record goes to one side only, and only the training side is copied. I ran the experiments again. Every result on this page comes from the corrected version, except the early model’s 99.90%.</p>
      </section>

      <section className="sec sec--side sec--limits">
        <h2 className="h2">What this does not show yet</h2>
        <ul className="limits">
          <li><b>It was a simulation.</b> Two clients ran on one machine, not in real organisations over a real network.</li>
          <li><b>Local data is not a full privacy guarantee.</b> Someone who sees the shared updates might still work out something about the data behind them. The next step is to add calibrated noise to those updates.</li>
          <li><b>A new network needs its own training.</b> A model trained on one network dataset reached only 56% accuracy on the other, where guessing gives about 50%.</li>
          <li><b>Some conditions are untested.</b> I have not tried it on live streaming data, or against attackers who shape their traffic to avoid it.</li>
        </ul>
      </section>

      <section className="sec">
        <details className="eng">
          <summary>Details for engineers</summary>
          <div className="eng__in">
            <div className="eng__block">
              <h3>Model</h3>
              <p>Network branch: 63 inputs, normalisation, Dense 128, LayerNorm, dropout 0.3, Dense 64. Text branch: 10,000-token vocabulary, 128-wide embedding, bidirectional LSTM 64, LayerNorm, dropout 0.3, Dense 64.</p>
              <p>The two 64-value outputs are added, not concatenated. The local head is Dense 64, Dense 32 and one sigmoid.</p>
            </div>
            <Table
              title="Training"
              head={['Setting', 'Value']}
              rows={[
                ['Versions', 'Python 3.12, TensorFlow 2.16, Flower 1.10, scikit-learn 1.5, SHAP 0.46'],
                ['Optimiser', 'Adam, learning rate 0.0005, gradient norm clipped to 1.0'],
                ['Batch size', '2048 centralised, 256 federated'],
                ['Length', '15 epochs centralised; 5 rounds of 5 local epochs federated'],
                ['Split', '80/20, stratified, on unique rows'],
                ['Seeds', '42, 123, 2024'],
              ]}
            />
            <Table
              title="Data"
              head={['Dataset', 'What is in it']}
              rows={[
                ['CIC-APT-IIoT-2024', 'About 9.5 million flows, fewer than 1,100 malicious'],
                ['UNSW-NB15', 'More than 119,000 unique malicious flows in nine attack categories'],
                ['Linux-APT-2024', 'Host logs'],
              ]}
              note="I used a balanced 100,000 records from each. Seven identifier columns, such as IP addresses, ports and timestamps, were removed from CIC because they would not carry over to another network."
            />
            <Table
              title="Trained in one place"
              head={['Dataset', 'AUPRC']}
              rows={[['CIC, with logs', '0.9998 ± 0.0000'], ['UNSW, with logs', '0.9747 ± 0.0041']]}
              note="Mean of three seeds. UNSW is the more honest sign of how well it generalises, because its attacks are far more varied."
            />
            <Table
              title="Federated comparison"
              head={['Method', 'Accuracy', 'Precision', 'Recall', 'AUPRC']}
              rows={[
                ['FedAvg', '0.7154', '0.6801', '0.9796', '0.7894'],
                ['FedProx, µ = 0.1', '0.8290', '0.7494', '0.9421', '0.9553'],
                ['FedPer', '0.8491', '0.8515', '0.7659', '0.9657'],
              ]}
              note="UNSW flows on client 1, Linux-APT logs on client 2, after five rounds."
            />
            <Table
              title="What each change added"
              head={['Configuration', 'AUPRC', 'Recall']}
              rows={[
                ['A: concatenation', '0.9700', '0.9596'],
                ['B: addition with LayerNorm', '0.9732', '0.9824'],
                ['C: B plus one-way conflicting pairs', '0.9704', '0.9813'],
                ['D: B plus two-way conflicting pairs', '0.9737', '0.9647'],
              ]}
              note="Ablation on UNSW with logs. The differences are small and this is a single seed, so the order of B and D needs more runs."
            />
            <div className="eng__block">
              <h3>Later malware and SHAP</h3>
              <p>Lumma Stealer, 159 malicious flows: precision 1.0000, recall 0.6164, F1 0.7626. Latrodectus, 408 flows: precision 1.0000, recall 0.4681, F1 0.6377. No false positives on either.</p>
              <p>The first SHAP check used 20 test samples. The second used 500, and its top network feature was the TCP SYN count on CIC and destination time to live on UNSW.</p>
            </div>
          </div>
        </details>
      </section>
    </WorkPage>
  );
}
