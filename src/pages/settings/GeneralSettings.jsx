import useAndieStore from '../../store/useAndieStore';

export default function GeneralSettings() {
  const settings = useAndieStore((s) => s.settings);
  const set = useAndieStore((s) => s.setSetting);

  return (
    <div className="settings-tab">
      <div className="setting-group">
        <h3 className="setting-group__title">System</h3>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Startup Mode</span>
            <span className="setting-row__desc">How ANDIE initializes on launch</span>
          </div>
          <select
            className="setting-select"
            value={settings.startupMode}
            onChange={(e) => set('startupMode', e.target.value)}
          >
            <option value="active">Active</option>
            <option value="standby">Standby</option>
            <option value="silent">Silent</option>
          </select>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Startup Greeting</span>
            <span className="setting-row__desc">V.A.L speaks a greeting on load</span>
          </div>
          <label className="setting-toggle">
            <input
              type="checkbox"
              checked={settings.startupGreeting}
              onChange={(e) => set('startupGreeting', e.target.checked)}
            />
            <span className="setting-toggle__track" />
          </label>
        </div>
      </div>

      <div className="setting-group">
        <h3 className="setting-group__title">Profile</h3>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Active Profile</span>
            <span className="setting-row__desc">Current operating profile</span>
          </div>
          <select
            className="setting-select"
            value={settings.activeProfile}
            onChange={(e) => set('activeProfile', e.target.value)}
          >
            <option value="default">Default</option>
            <option value="development">Development</option>
            <option value="production">Production</option>
          </select>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Timezone</span>
            <span className="setting-row__desc">System clock reference</span>
          </div>
          <input
            className="setting-input"
            type="text"
            value={settings.timezone}
            onChange={(e) => set('timezone', e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
