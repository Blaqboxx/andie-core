function scoreLevel(value) {
  if (value >= 0.67) {
    return 'risk-high';
  }
  if (value >= 0.34) {
    return 'risk-mid';
  }
  return 'risk-low';
}

function colorForTrend(key) {
  if (key === 'rising') {
    return 'bar-green';
  }
  if (key === 'stable') {
    return 'bar-dim';
  }
  if (key === 'falling') {
    return 'bar-amber';
  }
  return 'bar-red';
}

function DistributionBars({ title, data }) {
  const entries = Object.entries(data || {});
  const max = Math.max(1, ...entries.map(([, value]) => value));

  return (
    <section className="telemetry-block">
      <h4>{title}</h4>
      {entries.length === 0 && <p className="telemetry-empty">No distribution data.</p>}
      {entries.map(([key, value]) => (
        <div key={key} className="bar-row">
          <span className="bar-label">{key}</span>
          <div className="bar-track">
            <div
              className={`bar-fill ${colorForTrend(key)}`}
              style={{ width: `${(value / max) * 100}%` }}
            />
          </div>
          <span className="bar-value">{value}</span>
        </div>
      ))}
    </section>
  );
}

export default function TelemetryTab({ telemetryCenter, selectedRun }) {
  const risk = telemetryCenter?.risk_indicators || {
    rollback_frequency: 0,
    confidence_decay_rate: 0,
    telemetry_volatility_index: 0,
  };

  return (
    <div className="pane telemetry-pane">
      <h3>Telemetry Center</h3>

      {selectedRun && (
        <div className="selected-run-overlay">
          <strong>Selected run {selectedRun.execution_id.slice(0, 12)}</strong>
          <span>confidence {selectedRun.confidence_score.toFixed(3)}</span>
          <span>{selectedRun.confidence_trend}</span>
        </div>
      )}

      <div className="kpi-row">
        <div className={`kpi-card ${scoreLevel(risk.rollback_frequency)}`}>
          <span className="kpi-title">Rollback Frequency</span>
          <strong>{risk.rollback_frequency.toFixed(3)}</strong>
        </div>
        <div className={`kpi-card ${scoreLevel(risk.confidence_decay_rate)}`}>
          <span className="kpi-title">Confidence Decay Rate</span>
          <strong>{risk.confidence_decay_rate.toFixed(3)}</strong>
        </div>
        <div className={`kpi-card ${scoreLevel(risk.telemetry_volatility_index)}`}>
          <span className="kpi-title">Telemetry Volatility Index</span>
          <strong>{risk.telemetry_volatility_index.toFixed(3)}</strong>
        </div>
      </div>

      <DistributionBars title="Confidence Trend Distribution" data={telemetryCenter?.by_confidence_trend || {}} />
      <DistributionBars title="Confidence Band Distribution" data={telemetryCenter?.confidence_bands || {}} />
    </div>
  );
}
