import ChatSurface from '../chat/ChatSurface';

export default function ChatTab({ selectedRun }) {
  const selectedRunContext = selectedRun
    ? {
        execution_id: selectedRun.execution_id,
        adapter_id: selectedRun.adapter_id,
        capability_id: selectedRun.capability_id,
        lifecycle_state: selectedRun.lifecycle_state,
        confidence_score: selectedRun.confidence_score,
        confidence_trend: selectedRun.confidence_trend,
        rollback_triggered: selectedRun.rollback_triggered,
      }
    : null;

  return (
    <div className="pane chat-pane">
      <h3>Operational Copilot</h3>
      <ChatSurface selectedRunContext={selectedRunContext} />
    </div>
  );
}
