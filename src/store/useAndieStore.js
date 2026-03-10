import { create } from 'zustand';
import { emit } from '../orchestrator/eventBus';

// ─── Default Settings ─────────────────────────────────────
const DEFAULT_SETTINGS = {
  // General
  startupMode: 'active',
  startupGreeting: true,
  activeProfile: 'default',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,

  // Voice
  voiceEnabled: true,
  responseStyle: 'concise',
  wakePhrase: 'hey andie',
  speechSpeed: 1.0,
  speechVolume: 1.0,

  // Security
  approvalRequired: true,
  internetRestricted: false,
  internetMode: 'verified',
  commandLogging: true,
  permissionMode: 'standard',

  // Learning
  learningEnabled: true,
  approvalBeforeMemory: true,
  confidenceThreshold: 0.7,

  // Interface
  orbBrightness: 1.0,
  videoFeedDefault: false,
  alertDensity: 'normal',
  panelVisibility: { status: true, dialogue: true, tasks: true, surveillance: true },

  // Advanced
  debugMode: false,
  eventDiagnostics: false,
};

// ─── Persistence ──────────────────────────────────────────
const STORAGE_KEY = 'andie-core-settings';
const DEVICE_STORAGE_KEY = 'andie-core-devices';
const DIALOGUE_STORAGE_KEY = 'andie-core-dialogue';
const CONVERSATION_ID_KEY = 'andie-conversation-id';

function loadConversationId() {
  try {
    const id = localStorage.getItem(CONVERSATION_ID_KEY);
    if (id) return id;
  } catch { /* ignore */ }
  const newId = `conv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  localStorage.setItem(CONVERSATION_ID_KEY, newId);
  return newId;
}

function loadDialogue() {
  try {
    const raw = localStorage.getItem(DIALOGUE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.slice(-200);
    }
  } catch { /* ignore */ }
  return [];
}

function loadPersistedSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch { /* ignore corrupt data */ }
  return { ...DEFAULT_SETTINGS };
}

function loadPersistedDevices() {
  try {
    const raw = localStorage.getItem(DEVICE_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return {};
}

const persistedDevices = loadPersistedDevices();

const useAndieStore = create((set, get) => ({
  // Connection status
  andie: { connected: false, status: 'offline' },
  val: { connected: false, status: 'offline' },
  sentinel: { connected: false, status: 'offline' },

  // Socket.IO transport
  socketStatus: 'disconnected',  // disconnected | connected | reconnecting | error
  socketId: null,
  serverInfo: null,

  // Devices
  selectedMic: persistedDevices.selectedMic || 'default',
  selectedSpeaker: persistedDevices.selectedSpeaker || 'default',
  selectedCamera: persistedDevices.selectedCamera || 'default',
  availableDevices: { audioinput: [], audiooutput: [], videoinput: [] },
  setDevice: (key, value) => set({ [key]: value }),
  setAvailableDevices: (devices) => set({ availableDevices: devices }),

  // Operating mode — engineer | executive | creative | security
  operatingMode: 'engineer',
  setOperatingMode: (mode) => set({ operatingMode: mode }),

  // Wake state — sleep | awake
  wakeMode: 'sleep',
  stayAwake: false,
  setWakeMode: (mode) => set({ wakeMode: mode }),
  setStayAwake: (val) => set({ stayAwake: val }),

  // Voice orb — idle | listening | processing | speaking | alert
  orbState: 'idle',
  setOrbState: (state) => set({ orbState: state }),

  // Voice confidence feedback
  lastHeard: null,       // last recognized transcript
  lastConfidence: null,  // 0–1 confidence score
  setVoiceConfidence: (text, confidence) => set({ lastHeard: text, lastConfidence: confidence }),

  // Dialogue feed — timestamped + persistent
  conversationId: loadConversationId(),
  dialogue: loadDialogue(),
  _dialogueSeq: 0,
  addDialogue: (entry) =>
    set((s) => {
      const newEntry = {
        ...entry,
        id: `d-${++s._dialogueSeq}-${Date.now()}`,
        createdAt: Date.now(),
        conversationId: s.conversationId,
      };
      const next = [...s.dialogue, newEntry];
      // Persist last 200 entries
      try { localStorage.setItem(DIALOGUE_STORAGE_KEY, JSON.stringify(next.slice(-200))); } catch { /* full */ }
      return { dialogue: next };
    }),
  clearDialogue: () => {
    localStorage.removeItem(DIALOGUE_STORAGE_KEY);
    const newId = `conv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    localStorage.setItem(CONVERSATION_ID_KEY, newId);
    set({ dialogue: [], conversationId: newId, _dialogueSeq: 0 });
  },

  // Last action tracking
  lastAction: null,
  lastIntent: null,   // last matched intent id from vocabulary engine
  lastResolvedPhrase: null,  // continuity-resolved phrase (null if no resolution)
  lastResponseLayer: null,   // 'fast' | 'deep'
  lastPipelineLatency: null, // ms
  timestamp: null,

  // ANDIE response
  andieResponse: null,
  andieStatus: 'idle', // idle | pending | complete | error

  // Active nav
  activeNav: 'home',
  setActiveNav: (id) => set({ activeNav: id }),

  // Tasks
  tasks: [],
  addTask: (task) => set((s) => ({ tasks: [...s.tasks, task] })),
  updateTask: (id, patch) =>
    set((s) => ({
      tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    })),

  // Internet retrieval
  retrievalStatus: 'idle',  // idle | fetching | error
  lastRetrieval: null,      // { url, source, trust, snippet, timestamp }
  setRetrievalStatus: (status) => set({ retrievalStatus: status }),
  setLastRetrieval: (data) => set({ lastRetrieval: data }),

  // Sentinel events
  events: [],
  addEvent: (event) =>
    set((s) => ({ events: [{ ...event, id: Date.now() }, ...s.events] })),

  // Connection actions
  setConnection: (system, status) =>
    set((s) => ({ [system]: { ...s[system], ...status } })),

  // Mic press — full simulated loop
  micPress: () => {
    const { orbState } = get();

    if (orbState === 'listening') {
      // Stop listening
      set({ orbState: 'idle' });
      emit('VOICE_INPUT', { action: 'stop' });
      return;
    }

    // Start listening
    set({ orbState: 'listening' });
    emit('VOICE_INPUT', { action: 'start' });

    set((s) => ({
      dialogue: [...s.dialogue, { id: Date.now(), from: 'system', text: 'ANDIE listening.' }],
    }));

    // Simulate processing after 2s
    setTimeout(() => {
      set({ orbState: 'processing' });
      emit('COMMAND_RECEIVED', { text: 'Voice input captured' });

      set((s) => ({
        dialogue: [...s.dialogue, { id: Date.now(), from: 'user', text: 'Voice input captured' }],
      }));

      // Simulate response after 1.5s more
      setTimeout(() => {
        set({ orbState: 'speaking' });

        const response = 'All systems nominal. Standing by.';
        emit('SYSTEM_RESPONSE', { from: 'ANDIE', text: response });

        set((s) => ({
          dialogue: [...s.dialogue, { id: Date.now(), from: 'andie', text: response }],
          andieResponse: response,
          andieStatus: 'complete',
          lastAction: 'voiceLoop',
          timestamp: Date.now(),
        }));

        // Return to idle after speaking
        setTimeout(() => {
          set({ orbState: 'idle' });
        }, 2000);
      }, 1500);
    }, 2000);
  },

  // ─── Settings ───────────────────────────────────────────
  activeSettingsTab: 'general',
  setActiveSettingsTab: (tab) => set({ activeSettingsTab: tab }),

  settings: loadPersistedSettings(),

  setSetting: (key, value) =>
    set((s) => ({ settings: { ...s.settings, [key]: value } })),

  setNestedSetting: (key, subKey, value) =>
    set((s) => ({
      settings: {
        ...s.settings,
        [key]: { ...s.settings[key], [subKey]: value },
      },
    })),

  // Generic state update
  patch: (partial) => set(partial),

  // ─── Settings Persistence ───────────────────────────────
  saveSettings: () => {
    const { settings, selectedMic, selectedSpeaker, selectedCamera } = get();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    localStorage.setItem(DEVICE_STORAGE_KEY, JSON.stringify({ selectedMic, selectedSpeaker, selectedCamera }));
  },

  resetSettings: () => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(DEVICE_STORAGE_KEY);
    set({
      settings: { ...DEFAULT_SETTINGS },
      selectedMic: 'default',
      selectedSpeaker: 'default',
      selectedCamera: 'default',
    });
  },
}));

export default useAndieStore;
