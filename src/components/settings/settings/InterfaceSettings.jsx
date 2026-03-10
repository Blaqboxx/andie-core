import useAndieStore from '../../store/useAndieStore';

export default function InterfaceSettings() {
  const settings = useAndieStore((s) => s.settings);
  const set = useAndieStore((s) => s.setSetting);
  const setNested = useAndieStore((s) => s.setNestedSetting);

  return (
    <div className="settings-tab">
      <div className="setting-group">
        <h3 className="setting-group__title">Dashboard Display</h3>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Orb Brightness</span>
            <span className="setting-row__desc">Glow intensity of the Voice Orb</span>
          </div>
          <div className="setting-slider">
            <input
              type="range"
              min="0.2"
              max="1.0"
              step="0.05"
              value={settings.orbBrightness}
              onChange={(e) => set('orbBrightness', parseFloat(e.target.value))}
            />
            <span className="setting-slider__value">{Math.round(settings.orbBrightness * 100)}%</span>
          </div>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Video Feed Default</span>
            <span className="setting-row__desc">Auto-start camera feeds on load</span>
          </div>
          <label className="setting-toggle">
            <input
              type="checkbox"
              checked={settings.videoFeedDefault}
              onChange={(e) => set('videoFeedDefault', e.target.checked)}
            />
            <span className="setting-toggle__track" />
          </label>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Alert Density</span>
            <span className="setting-row__desc">How many status alerts are visible at once</span>
          </div>
          <select
            className="setting-select"
            value={settings.alertDensity}
            onChange={(e) => set('alertDensity', e.target.value)}
          >
            <option value="minimal">Minimal</option>
            <option value="normal">Normal</option>
            <option value="verbose">Verbose</option>
          </select>
        </div>
      </div>

      <div className="setting-group">
        <h3 className="setting-group__title">Panel Visibility</h3>

        {[
          { key: 'status', label: 'Status Panel', desc: 'Right-side connection monitor' },
          { key: 'dialogue', label: 'Dialogue Feed', desc: 'Voice interaction log' },
          { key: 'tasks', label: 'Tasks Section', desc: 'Active task cards' },
          { key: 'surveillance', label: 'Surveillance Grid', desc: 'Camera feed matrix' },
        ].map((panel) => (
          <div key={panel.key} className="setting-row">
            <div className="setting-row__label">
              <span className="setting-row__name">{panel.label}</span>
              <span className="setting-row__desc">{panel.desc}</span>
            </div>
            <label className="setting-toggle">
              <input
                type="checkbox"
                checked={settings.panelVisibility[panel.key]}
                onChange={(e) => setNested('panelVisibility', panel.key, e.target.checked)}
              />
              <span className="setting-toggle__track" />
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}
