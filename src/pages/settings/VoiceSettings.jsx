import useAndieStore from '../../store/useAndieStore';

export default function VoiceSettings() {
  const settings = useAndieStore((s) => s.settings);
  const set = useAndieStore((s) => s.setSetting);

  return (
    <div className="settings-tab">
      <div className="setting-group">
        <h3 className="setting-group__title">V.A.L Voice Engine</h3>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Voice Enabled</span>
            <span className="setting-row__desc">Master switch — disables mic input and speech output</span>
          </div>
          <label className="setting-toggle">
            <input
              type="checkbox"
              checked={settings.voiceEnabled}
              onChange={(e) => set('voiceEnabled', e.target.checked)}
            />
            <span className="setting-toggle__track" />
          </label>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Response Style</span>
            <span className="setting-row__desc">How verbose ANDIE responses are</span>
          </div>
          <select
            className="setting-select"
            value={settings.responseStyle}
            onChange={(e) => set('responseStyle', e.target.value)}
          >
            <option value="minimal">Minimal</option>
            <option value="concise">Concise</option>
            <option value="detailed">Detailed</option>
          </select>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Wake Phrase</span>
            <span className="setting-row__desc">Phrase to activate voice from idle</span>
          </div>
          <input
            className="setting-input"
            type="text"
            value={settings.wakePhrase}
            onChange={(e) => set('wakePhrase', e.target.value)}
          />
        </div>
      </div>

      <div className="setting-group">
        <h3 className="setting-group__title">Speech Output</h3>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Speech Speed</span>
            <span className="setting-row__desc">Playback rate for spoken responses</span>
          </div>
          <div className="setting-slider">
            <input
              type="range"
              min="0.5"
              max="2"
              step="0.1"
              value={settings.speechSpeed}
              onChange={(e) => set('speechSpeed', parseFloat(e.target.value))}
            />
            <span className="setting-slider__value">{settings.speechSpeed.toFixed(1)}x</span>
          </div>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Speech Volume</span>
            <span className="setting-row__desc">Output volume for V.A.L voice</span>
          </div>
          <div className="setting-slider">
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.speechVolume}
              onChange={(e) => set('speechVolume', parseFloat(e.target.value))}
            />
            <span className="setting-slider__value">{Math.round(settings.speechVolume * 100)}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
