import useAndieStore from '../../store/useAndieStore';
import { setDiagnostics } from '../../../../orchestrator/eventBus';
import { connectSocket, disconnectSocket } from '../../services/socketService';
import { getRegisteredCommands } from '../../services/voiceService';
import VocabularyRegistry from '../../components/VocabularyRegistry';

export default function AdvancedSettings() {
  const settings = useAndieStore((s) => s.settings);
  const set = useAndieStore((s) => s.setSetting);
  const andie = useAndieStore((s) => s.andie);
  const val = useAndieStore((s) => s.val);
  const sentinel = useAndieStore((s) => s.sentinel);
  const orbState = useAndieStore((s) => s.orbState);
  const operatingMode = useAndieStore((s) => s.operatingMode);
  const setMode = useAndieStore((s) => s.setOperatingMode);
  const events = useAndieStore((s) => s.events);
  const dialogue = useAndieStore((s) => s.dialogue);
  const socketStatus = useAndieStore((s) => s.socketStatus);
  const socketId = useAndieStore((s) => s.socketId);
  const serverInfo = useAndieStore((s) => s.serverInfo);

  const connectors = [
    { label: 'ANDIE Connector', status: andie },
    { label: 'V.A.L Connector', status: val },
    { label: 'Sentinel Connector', status: sentinel },
  ];

  return (
    <div className="settings-tab">
      <div className="setting-group">
        <h3 className="setting-group__title">Module Heartbeat</h3>
        {connectors.map((c) => (
          <div key={c.label} className="setting-row">
            <div className="setting-row__label">
              <span className="setting-row__name">{c.label}</span>
              <span className="setting-row__desc">{c.status.status}</span>
            </div>
            <div className="setting-status">
              <span className={`setting-status__dot setting-status__dot--${c.status.connected ? 'online' : 'offline'}`} />
              <span className="setting-status__text">{c.status.connected ? 'ONLINE' : 'OFFLINE'}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="setting-group">
        <h3 className="setting-group__title">Event Diagnostics</h3>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Event Bus Status</span>
            <span className="setting-row__desc">Pub/sub message bus</span>
          </div>
          <div className="setting-status">
            <span className="setting-status__dot setting-status__dot--online" />
            <span className="setting-status__text">ACTIVE</span>
          </div>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Voice Orb State</span>
            <span className="setting-row__desc">Current recognition lifecycle phase</span>
          </div>
          <div className="setting-status">
            <span className={`setting-status__dot setting-status__dot--${orbState === 'idle' ? 'online' : orbState === 'alert' ? 'offline' : 'warning'}`} />
            <span className="setting-status__text">{orbState.toUpperCase()}</span>
          </div>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Events Logged</span>
            <span className="setting-row__desc">Total Sentinel event entries</span>
          </div>
          <span className="setting-status__text">{events.length}</span>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Dialogue Entries</span>
            <span className="setting-row__desc">Total voice interaction records</span>
          </div>
          <span className="setting-status__text">{dialogue.length}</span>
        </div>
      </div>

      <div className="setting-group">
        <h3 className="setting-group__title">Debug Controls</h3>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Event Diagnostics</span>
            <span className="setting-row__desc">Log all event bus traffic to console</span>
          </div>
          <label className="setting-toggle">
            <input
              type="checkbox"
              checked={settings.eventDiagnostics}
              onChange={(e) => {
                set('eventDiagnostics', e.target.checked);
                setDiagnostics(e.target.checked);
              }}
            />
            <span className="setting-toggle__track" />
          </label>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Debug Mode</span>
            <span className="setting-row__desc">Enable verbose logging across all modules</span>
          </div>
          <label className="setting-toggle">
            <input
              type="checkbox"
              checked={settings.debugMode}
              onChange={(e) => set('debugMode', e.target.checked)}
            />
            <span className="setting-toggle__track" />
          </label>
        </div>
      </div>

      <div className="setting-group">
        <h3 className="setting-group__title">Operating Mode</h3>
        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Active Mode</span>
            <span className="setting-row__desc">Controls vocabulary layer priority and response style</span>
          </div>
          <select
            className="setting-select"
            value={operatingMode}
            onChange={(e) => setMode(e.target.value)}
          >
            <option value="engineer">Engineer</option>
            <option value="executive">Executive</option>
            <option value="creative">Creative</option>
            <option value="security">Security Sentinel</option>
          </select>
        </div>
      </div>

      <div className="setting-group">
        <h3 className="setting-group__title">Vocabulary + Action Registry</h3>
        <VocabularyRegistry />
      </div>

      <div className="setting-group">
        <h3 className="setting-group__title">Registered Intents</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', padding: '4px 0' }}>
          {getRegisteredCommands().map((cmd) => (
            <span
              key={cmd}
              style={{
                fontSize: '11px',
                padding: '4px 10px',
                borderRadius: '6px',
                background: 'rgba(0, 255, 136, 0.08)',
                border: '1px solid rgba(0, 255, 136, 0.15)',
                color: '#00ff88',
                fontFamily: "'Courier New', monospace",
                letterSpacing: '0.3px',
              }}
            >
              {cmd}
            </span>
          ))}
        </div>
      </div>

      <div className="setting-group">
        <h3 className="setting-group__title">WebSocket Status</h3>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Socket.IO</span>
            <span className="setting-row__desc">Real-time backend transport — {socketId || 'no session'}</span>
          </div>
          <div className="setting-status">
            <span className={`setting-status__dot setting-status__dot--${socketStatus === 'connected' ? 'online' : socketStatus === 'reconnecting' ? 'warning' : 'offline'}`} />
            <span className="setting-status__text">{socketStatus.toUpperCase()}</span>
          </div>
        </div>

        {serverInfo && (
          <div className="setting-row">
            <div className="setting-row__label">
              <span className="setting-row__name">Backend Server</span>
              <span className="setting-row__desc">{serverInfo.server} v{serverInfo.version}</span>
            </div>
            <span className="setting-status__text">uptime {Math.round(serverInfo.uptime)}s</span>
          </div>
        )}

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Transport Control</span>
            <span className="setting-row__desc">Manually connect or disconnect the socket</span>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              className="setting-select"
              style={{ cursor: 'pointer' }}
              onClick={connectSocket}
              disabled={socketStatus === 'connected'}
            >
              Connect
            </button>
            <button
              className="setting-select"
              style={{ cursor: 'pointer' }}
              onClick={disconnectSocket}
              disabled={socketStatus !== 'connected'}
            >
              Disconnect
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
