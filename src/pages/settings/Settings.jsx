import useAndieStore from '../store/useAndieStore';
import GeneralSettings from './settings/GeneralSettings';
import VoiceSettings from './settings/VoiceSettings';
import DeviceSettings from './settings/DeviceSettings';
import SecuritySettings from './settings/SecuritySettings';
import LearningSettings from './settings/LearningSettings';
import InterfaceSettings from './settings/InterfaceSettings';
import AdvancedSettings from './settings/AdvancedSettings';
import './Settings.css';

const TABS = [
  { id: 'general', label: 'General', icon: '⌂' },
  { id: 'voice', label: 'Voice', icon: '🎙' },
  { id: 'devices', label: 'Devices', icon: '🔊' },
  { id: 'security', label: 'Security', icon: '⛨' },
  { id: 'learning', label: 'Learning', icon: '✦' },
  { id: 'interface', label: 'Interface', icon: '◧' },
  { id: 'advanced', label: 'Advanced', icon: '⚙' },
];

const TAB_COMPONENTS = {
  general: GeneralSettings,
  voice: VoiceSettings,
  devices: DeviceSettings,
  security: SecuritySettings,
  learning: LearningSettings,
  interface: InterfaceSettings,
  advanced: AdvancedSettings,
};

export default function Settings() {
  const activeTab = useAndieStore((s) => s.activeSettingsTab);
  const setActiveTab = useAndieStore((s) => s.setActiveSettingsTab);
  const saveSettings = useAndieStore((s) => s.saveSettings);
  const resetSettings = useAndieStore((s) => s.resetSettings);

  const ActivePanel = TAB_COMPONENTS[activeTab] || GeneralSettings;

  const handleSave = () => {
    saveSettings();
    useAndieStore.getState().addEvent({ type: 'info', message: 'Settings saved to local storage', time: 'now' });
  };

  const handleReset = () => {
    resetSettings();
    useAndieStore.getState().addEvent({ type: 'warning', message: 'Settings reset to defaults', time: 'now' });
  };

  return (
    <div className="settings">
      <div className="settings__header">
        <h2 className="settings__title">⚙ System Settings</h2>
        <span className="settings__subtitle">ANDIE-Core Control Authority</span>
      </div>

      <div className="settings__body">
        <nav className="settings__tabs">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              className={`settings__tab ${activeTab === tab.id ? 'settings__tab--active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span className="settings__tab-icon">{tab.icon}</span>
              <span className="settings__tab-label">{tab.label}</span>
            </button>
          ))}
        </nav>

        <div className="settings__panel">
          <ActivePanel />
        </div>
      </div>

      <div className="settings__actions">
        <button className="settings__btn settings__btn--reset" onClick={handleReset}>
          Reset Defaults
        </button>
        <button className="settings__btn settings__btn--save" onClick={handleSave}>
          Save Settings
        </button>
      </div>
    </div>
  );
}
