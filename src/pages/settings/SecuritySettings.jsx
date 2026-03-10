import useAndieStore from '../../store/useAndieStore';
import { getSentinelRules } from '../../services/sentinelService';

const RULES = getSentinelRules();

export default function SecuritySettings() {
  const settings = useAndieStore((s) => s.settings);
  const set = useAndieStore((s) => s.setSetting);

  return (
    <div className="settings-tab">
      <div className="setting-group">
        <h3 className="setting-group__title">Sentinel Authority</h3>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Approval Required</span>
            <span className="setting-row__desc">Sentinel must approve sensitive commands before execution</span>
          </div>
          <label className="setting-toggle">
            <input
              type="checkbox"
              checked={settings.approvalRequired}
              onChange={(e) => set('approvalRequired', e.target.checked)}
            />
            <span className="setting-toggle__track" />
          </label>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Internet Restricted</span>
            <span className="setting-row__desc">Block outbound requests unless explicitly allowed</span>
          </div>
          <label className="setting-toggle">
            <input
              type="checkbox"
              checked={settings.internetRestricted}
              onChange={(e) => set('internetRestricted', e.target.checked)}
            />
            <span className="setting-toggle__track" />
          </label>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Internet Mode</span>
            <span className="setting-row__desc">Controls how ANDIE retrieves external information</span>
          </div>
          <select
            className="setting-select"
            value={settings.internetMode}
            onChange={(e) => set('internetMode', e.target.value)}
          >
            <option value="off">Off — No retrieval</option>
            <option value="verified">Verified only — Trusted sources</option>
            <option value="approval">Approval required — Ask before untrusted</option>
          </select>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Command Logging</span>
            <span className="setting-row__desc">Log all commands to Sentinel's event stream</span>
          </div>
          <label className="setting-toggle">
            <input
              type="checkbox"
              checked={settings.commandLogging}
              onChange={(e) => set('commandLogging', e.target.checked)}
            />
            <span className="setting-toggle__track" />
          </label>
        </div>
      </div>

      <div className="setting-group">
        <h3 className="setting-group__title">Permission Level</h3>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Permission Mode</span>
            <span className="setting-row__desc">Governs how strictly Sentinel enforces access control</span>
          </div>
          <select
            className="setting-select"
            value={settings.permissionMode}
            onChange={(e) => set('permissionMode', e.target.value)}
          >
            <option value="permissive">Permissive</option>
            <option value="standard">Standard</option>
            <option value="strict">Strict</option>
          </select>
        </div>
      </div>

      <div className="setting-group">
        <h3 className="setting-group__title">⛨ Active Sentinel Rules</h3>

        {RULES.map((rule) => (
          <div key={rule.id} className="setting-row">
            <div className="setting-row__label">
              <span className="setting-row__name">{rule.name}</span>
              <span className="setting-row__desc">
                {rule.strictOnly ? 'Active in Strict mode only' : 'Active based on settings above'}
              </span>
            </div>
            <div className="setting-status">
              <span className={`setting-status__dot setting-status__dot--${
                rule.strictOnly
                  ? (settings.permissionMode === 'strict' ? 'online' : 'offline')
                  : 'online'
              }`} />
              <span className="setting-status__text">
                {rule.strictOnly
                  ? (settings.permissionMode === 'strict' ? 'ARMED' : 'STANDBY')
                  : 'ARMED'}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
