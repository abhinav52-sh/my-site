const Map = ({ name }) => <div className="fed__map"><canvas aria-hidden="true" /><span>{name}</span></div>;

export const LiveTraining = () => (
  <figure className="live" data-fed>
    <div className="live__row">
      <div className="live__say"><b className="live__score" data-score>&nbsp;</b><p>right when the clients share <b>the whole model</b></p></div>
      <Map name="Client 1" /><Map name="Client 2" />
    </div>
    <div className="live__row">
      <div className="live__say"><b className="live__score" data-score>&nbsp;</b><p>right when each keeps <b>its final layer private</b></p></div>
      <Map name="Client 1" /><Map name="Client 2" />
    </div>
    <div className="live__foot">
      <button type="button" className="btn btn--ink" data-again disabled>Train again</button>
      <p data-round />
    </div>
    <p className="sr" role="status" />
  </figure>
);
