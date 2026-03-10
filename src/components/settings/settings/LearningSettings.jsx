import useAndieStore from '../../store/useAndieStore';

export default function LearningSettings() {
  const settings = useAndieStore((s) => s.settings);
  const set = useAndieStore((s) => s.setSetting);

  return (
    <div className="settings-tab">
      <div className="setting-group">
        <h3 className="setting-group__title">ANDIE Learning Engine</h3>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Learning Enabled</span>
            <span className="setting-row__desc">Allow ANDIE to accumulate knowledge from interactions</span>
          </div>
          <label className="setting-toggle">
            <input
              type="checkbox"
              checked={settings.learningEnabled}
              onChange={(e) => set('learningEnabled', e.target.checked)}
            />
            <span className="setting-toggle__track" />
          </label>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Approval Before Memory Write</span>
            <span className="setting-row__desc">Require explicit approval before persisting new memories</span>
          </div>
          <label className="setting-toggle">
            <input
              type="checkbox"
              checked={settings.approvalBeforeMemory}
              onChange={(e) => set('approvalBeforeMemory', e.target.checked)}
            />
            <span className="setting-toggle__track" />
          </label>
        </div>
      </div>

      <div className="setting-group">
        <h3 className="setting-group__title">Thresholds</h3>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Confidence Threshold</span>
            <span className="setting-row__desc">Minimum confidence level before ANDIE acts autonomously</span>
          </div>
          <div className="setting-slider">
            <input
              type="range"
              min="0.1"
              max="1.0"
              step="0.05"
              value={settings.confidenceThreshold}
              onChange={(e) => set('confidenceThreshold', parseFloat(e.target.value))}
            />
            <span className="setting-slider__value">{Math.round(settings.confidenceThreshold * 100)}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
