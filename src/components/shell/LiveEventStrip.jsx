function eventSeverity(eventItem) {
  const reason = String(eventItem.reason || '').toLowerCase();
  const toState = String(eventItem.to_state || '').toLowerCase();

  if (toState === 'halted' || reason.includes('rollback_failed')) {
    return 'critical';
  }
  if (toState.includes('rollback') || reason.includes('rollback')) {
    return 'warning';
  }
  return 'normal';
}

export default function LiveEventStrip({ events, onSelectRun }) {
  return (
    <footer className="live-event-strip">
      {(events || []).length === 0 && <span className="event-empty">No live events.</span>}
      {(events || []).map((item, index) => {
        const severity = eventSeverity(item);
        return (
          <button
            key={`${item.execution_id}-${item.timestamp}-${index}`}
            className={`event-pill event-${severity}`}
            onClick={() => onSelectRun(item.execution_id)}
            title={item.reason}
          >
            <span>{item.adapter_id}</span>
            <span>{item.to_state}</span>
            <span>{new Date(item.timestamp).toLocaleTimeString()}</span>
          </button>
        );
      })}
    </footer>
  );
}
