function formatBackendState({ stale, error }) {
  if (error) {
    return 'ERROR';
  }
  if (stale) {
    return 'STALE';
  }
  return 'ONLINE';
}

export default function StatusBar({
  statusBar,
  generatedAt,
  stale,
  loading,
  error,
  onProfileClick,
  onTighteningClick,
}) {
  const backendState = formatBackendState({ stale, error });

  return (
    <header className="status-bar">
      <button className="status-pill status-pill-profile" onClick={onProfileClick}>
        profile {statusBar.active_profile}
      </button>

      <button className="status-pill status-pill-tightening" onClick={onTighteningClick}>
        <span
          className={`tightening-dot ${statusBar.requires_immediate_tightening ? 'tightening-dot-hot' : 'tightening-dot-cool'}`}
        />
        tightening {String(statusBar.requires_immediate_tightening)}
      </button>

      <div className="status-pill">watchlist {statusBar.watchlist_count}</div>
      <div className="status-pill">records {statusBar.total_records}</div>

      <div className={`status-pill backend-state backend-state-${backendState.toLowerCase()}`}>
        backend {backendState}
      </div>

      {stale && <div className="status-pill status-pill-stale">stale snapshot</div>}
      {loading && <div className="status-pill">refreshing...</div>}
      {error && <div className="status-pill status-pill-error">{error}</div>}

      <div className="status-pill status-pill-time">{generatedAt ? new Date(generatedAt).toLocaleString() : 'no snapshot'}</div>

      <div className="status-actions">
        <button className="status-action">Pause</button>
        <button className="status-action status-action-halt">Halt</button>
      </div>
    </header>
  );
}
