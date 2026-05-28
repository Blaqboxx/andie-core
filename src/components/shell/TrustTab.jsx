function boolish(value) {
  return Boolean(value) ? 'yes' : 'no';
}

function scoreClass(score) {
  if (score < 0.4) {
    return 'risk-high';
  }
  if (score < 0.65) {
    return 'risk-mid';
  }
  return 'risk-low';
}

function AdapterTable({ title, rows, onSelect }) {
  return (
    <section className="trust-section">
      <h4>{title}</h4>
      <div className="trust-table">
        <div className="trust-row trust-head">
          <span>adapter</span>
          <span>reliability</span>
          <span>governance</span>
          <span>autonomy</span>
        </div>
        {(rows || []).map((row) => (
          <button key={row.adapter_id} className="trust-row" onClick={() => onSelect(row.adapter_id)}>
            <span>{row.adapter_id}</span>
            <span className={scoreClass(row.reliability_score)}>{row.reliability_score.toFixed(3)}</span>
            <span>{(row.governance_effectiveness_score ?? 0).toFixed(3)}</span>
            <span>{boolish(row.autonomy_eligible)}</span>
          </button>
        ))}
        {(rows || []).length === 0 && <p className="telemetry-empty">No adapter trust rows.</p>}
      </div>
    </section>
  );
}

export default function TrustTab({ trustCenter, onFilterAdapter, onWatchlistAdapter }) {
  const center = trustCenter || {
    adapter_rankings: [],
    top_adapters: [],
    watchlist_adapters: [],
    average_reliability_score: 0,
    average_governance_effectiveness: 0,
    autonomy_readiness: { ready: 0, supervised: 0, constrained: 0 },
  };

  return (
    <div className="pane trust-pane">
      <h3>Trust Center</h3>

      <div className="kpi-row">
        <div className={`kpi-card ${scoreClass(center.average_reliability_score)}`}>
          <span className="kpi-title">Avg Reliability</span>
          <strong>{center.average_reliability_score.toFixed(3)}</strong>
        </div>
        <div className={`kpi-card ${scoreClass(center.average_governance_effectiveness)}`}>
          <span className="kpi-title">Avg Governance Effectiveness</span>
          <strong>{center.average_governance_effectiveness.toFixed(3)}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-title">Autonomy Readiness</span>
          <strong>
            {center.autonomy_readiness.ready}/{center.autonomy_readiness.supervised}/{center.autonomy_readiness.constrained}
          </strong>
        </div>
      </div>

      <AdapterTable title="Adapter Rankings" rows={center.adapter_rankings} onSelect={onFilterAdapter} />
      <AdapterTable title="Top Adapters" rows={center.top_adapters} onSelect={onFilterAdapter} />
      <AdapterTable title="Watchlist Adapters" rows={center.watchlist_adapters} onSelect={onWatchlistAdapter} />
    </div>
  );
}
