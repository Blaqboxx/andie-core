function confidenceClass(score) {
  if (score < 0.4) {
    return 'confidence-low';
  }
  if (score < 0.65) {
    return 'confidence-medium';
  }
  return 'confidence-high';
}

function trendChip(trend) {
  if (trend === 'rising') {
    return 'trend-rising';
  }
  if (trend === 'falling') {
    return 'trend-falling';
  }
  if (trend === 'volatile' || trend === 'oscillating') {
    return 'trend-volatile';
  }
  return 'trend-stable';
}

function stateClass(state) {
  if (state === 'completed') {
    return 'state-completed';
  }
  if (state === 'failed') {
    return 'state-failed';
  }
  if (state === 'halted') {
    return 'state-halted';
  }
  if (state.startsWith('rollback')) {
    return 'state-rollback';
  }
  if (state === 'running' || state === 'executing') {
    return 'state-running';
  }
  return 'state-other';
}

export default function RunsTimeline({
  runs,
  replayIndex,
  selectedRunId,
  adapterFilter,
  riskFilterEnabled,
  onSelectRun,
  onReplayRequest,
  onClearAdapterFilter,
}) {
  const hasRuns = runs && runs.length > 0;
  const replayCount = Array.isArray(replayIndex)
    ? replayIndex.length
    : Object.keys(replayIndex || {}).length;

  return (
    <main className="runs-pane">
      <div className="runs-pane-header">
        <h2>Execution Timeline</h2>
        <div className="runs-pane-meta">
          <span>runs {runs.length}</span>
          <span>replay index {replayCount}</span>
          {riskFilterEnabled && <span className="filter-chip">risk filter on</span>}
          {adapterFilter && (
            <button className="filter-chip filter-chip-clear" onClick={onClearAdapterFilter}>
              adapter {adapterFilter} clear
            </button>
          )}
        </div>
      </div>

      {!hasRuns && (
        <div className="runs-empty">
          <h3>No runs recorded.</h3>
          <p>Execute adapter_runner_cli to generate run data.</p>
        </div>
      )}

      {hasRuns && (
        <div className="run-list">
          {runs.map((run) => {
            const isSelected = run.execution_id === selectedRunId;
            const verificationClass = `verification-${run.verification_result}`;
            return (
              <button
                key={run.execution_id}
                className={`run-card ${stateClass(run.lifecycle_state)} ${isSelected ? 'run-card-selected' : ''} ${run.rollback_triggered ? 'run-card-rollback' : ''}`}
                onClick={() => onSelectRun(run.execution_id)}
                onDoubleClick={() => onReplayRequest(run.execution_id)}
              >
                <div className="run-head">
                  <span className="run-id">{run.execution_id}</span>
                  <span className="run-time">{new Date(run.timestamp || run.started_at).toLocaleString()}</span>
                </div>

                <div className="run-meta">
                  <span>{run.adapter_id}</span>
                  <span>{run.capability_id}</span>
                  <span>{run.policy_profile || 'n/a'}</span>
                  <span className={`run-state ${stateClass(run.lifecycle_state)}`}>{run.lifecycle_state}</span>
                  <span className={`run-verification ${verificationClass}`}>{run.verification_result}</span>
                  <span>{run.rollback_triggered ? run.rollback_outcome || 'triggered' : 'no rollback'}</span>
                </div>

                <div className="confidence-row">
                  <div className="confidence-track">
                    <div
                      className={`confidence-fill ${confidenceClass(run.confidence_score)}`}
                      style={{ width: `${Math.max(0, Math.min(100, run.confidence_score * 100))}%` }}
                    />
                  </div>
                  <span className="confidence-score">{run.confidence_score.toFixed(3)}</span>
                  <span className={`trend-chip ${trendChip(run.confidence_trend)}`}>{run.confidence_trend}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </main>
  );
}
