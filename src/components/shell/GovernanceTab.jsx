function SuggestionCard({ suggestion, highlighted, onSelect }) {
  return (
    <button
      className={`governance-card ${highlighted ? 'governance-card-highlighted' : ''}`}
      onClick={() => onSelect(suggestion.id)}
    >
      <div className="governance-card-head">
        <strong>{suggestion.id}</strong>
        <span className={`severity severity-${suggestion.severity}`}>{suggestion.severity}</span>
      </div>
      <p>{suggestion.signal}</p>
      <small>{suggestion.reason}</small>
    </button>
  );
}

export default function GovernanceTab({
  governanceCenter,
  highlightedSuggestionId,
  profileOverride,
  onSuggestionSelect,
  onProjectionProfileSelect,
}) {
  const active = governanceCenter?.active || {
    profile: 'prod',
    watchlist_count: 0,
    requires_immediate_tightening: false,
    suggestions: [],
  };
  const projections = governanceCenter?.projections || {};
  const patch = governanceCenter?.overlay_patch_candidate || { profile: active.profile, recommended_changes: [] };
  const activePatchProfile = profileOverride || patch.profile;
  const projectedPatch = projections[activePatchProfile] || active;

  return (
    <div className="pane governance-pane">
      <h3>Governance Center</h3>

      <section className="governance-meta">
        <span>profile {active.profile}</span>
        <span>watchlist {active.watchlist_count}</span>
        <span>tightening {String(active.requires_immediate_tightening)}</span>
      </section>

      <section className="governance-section">
        <h4>Active Suggestions</h4>
        {(active.suggestions || []).map((suggestion) => (
          <SuggestionCard
            key={suggestion.id}
            suggestion={suggestion}
            highlighted={highlightedSuggestionId === suggestion.id}
            onSelect={onSuggestionSelect}
          />
        ))}
      </section>

      <section className="governance-section">
        <h4>Profile Projections</h4>
        <div className="projection-grid">
          {Object.keys(projections)
            .sort()
            .map((profile) => (
              <button
                key={profile}
                className={`projection-card ${activePatchProfile === profile ? 'projection-card-active' : ''}`}
                onClick={() => onProjectionProfileSelect(profile)}
              >
                <strong>{profile}</strong>
                <span>suggestions {(projections[profile]?.suggestions || []).length}</span>
                <span>tightening {String(projections[profile]?.requires_immediate_tightening)}</span>
              </button>
            ))}
        </div>
      </section>

      <section className="governance-section">
        <h4>Overlay Patch Candidate ({activePatchProfile})</h4>
        <div className="patch-list">
          {(patch.recommended_changes || []).map((item, index) => (
            <div key={`${item.action}-${index}`} className="patch-row">
              <strong>{item.action}</strong>
              <span>{item.target}</span>
              <span className={`severity severity-${item.severity}`}>{item.severity}</span>
            </div>
          ))}
          {(patch.recommended_changes || []).length === 0 && <p className="telemetry-empty">No patch candidates.</p>}
        </div>
        {projectedPatch && projectedPatch.profile !== patch.profile && (
          <p className="telemetry-empty">Projection selected: {projectedPatch.profile}. Patch preview currently mirrors active profile output.</p>
        )}
      </section>
    </div>
  );
}
