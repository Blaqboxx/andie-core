import { useEffect } from 'react';
import useAndieStore from './store/useAndieStore';
import ControlNav from './components/ControlNav';
import IntelligenceCore from './components/IntelligenceCore';
import StatusPanel from './components/StatusPanel';
import ActionControlBar from './components/ActionControlBar';
import Settings from './pages/Settings';
import { initCommands } from './services/initCommands';
import './App.css';

// Nav IDs that route into the Settings page with a specific tab
const SETTINGS_NAV = {
  settings: 'general',
  learning: 'learning',
  sentinel: 'security',
};

function App() {
  useEffect(() => {
    initCommands();
  }, []);

  const activeNav = useAndieStore((s) => s.activeNav);

  // Sync sidebar nav → Settings tab when learning/sentinel is clicked
  useEffect(() => {
    const tab = SETTINGS_NAV[activeNav];
    if (tab) {
      useAndieStore.getState().setActiveSettingsTab(tab);
    }
  }, [activeNav]);

  const showSettings = activeNav in SETTINGS_NAV;

  return (
    <div className="app-layout">
      <ControlNav />
      {showSettings ? <Settings /> : <IntelligenceCore />}
      <StatusPanel />
      <ActionControlBar />
    </div>
  );
}

export default App;
