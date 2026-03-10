// ═══════════════════════════════════════════════════════════
// Action Registry — Structured execution schemas
// Architecture: intent → action schema → handler
// ═══════════════════════════════════════════════════════════

// ─── Action Categories ───────────────────────────────────
export const ActionCategory = {
  UI: 'ui_navigation',
  SYSTEM: 'system_action',
  LEARNING: 'learning_action',
  SECURITY: 'security_action',
  VOICE: 'voice_control',
  RETRIEVAL: 'retrieval_action',
};

// ─── Action Registry ─────────────────────────────────────
// Each action is a structured schema, NOT loose text.
// Language is separated from execution.

const actions = new Map();

export function registerAction(id, schema) {
  actions.set(id, {
    id,
    ...schema,
    registeredAt: Date.now(),
  });
}

export function getAction(id) {
  return actions.get(id) || null;
}

export function getAllActions() {
  return [...actions.values()];
}

export function getActionsByCategory(category) {
  return [...actions.values()].filter((a) => a.category === category);
}

// ─── Execute an action by ID ─────────────────────────────
// Returns a structured result, never throws.
export function executeAction(id, context = {}) {
  const action = actions.get(id);
  if (!action) {
    return {
      success: false,
      intent: id,
      error: 'action_not_found',
      message: `No action registered for intent: ${id}`,
    };
  }

  try {
    const result = action.handler(context);
    return {
      success: true,
      intent: id,
      action_type: action.category,
      target: action.target,
      requires_confirmation: action.requiresConfirmation || false,
      result,
    };
  } catch (err) {
    return {
      success: false,
      intent: id,
      error: 'execution_error',
      message: err.message,
    };
  }
}

// ─── Register all core actions ───────────────────────────
// Called once at startup from vocabularyEngine.

export function registerCoreActions(deps) {
  const { useAndieStore, speak, startListening, stopListening, verifySource, fetchResource, getLastRetrieval, respond } = deps;

  // ── UI Actions ──────────────────────────────────────
  registerAction('greeting', {
    category: ActionCategory.UI,
    target: 'voice_response',
    requiresConfirmation: false,
    handler: (ctx) => {
      const text = ctx.normalizedText || '';
      const isMorning = /\bmorning\b/.test(text);
      const isEvening = /\bevening\b/.test(text);
      if (isMorning) {
        respond('Good morning. Systems stable.');
      } else if (isEvening) {
        respond('Good evening. All modules standing by.');
      } else {
        const greetings = [
          'Hello. Awaiting instruction.',
          'Hey. All systems online.',
          'Hello. What do you need?',
        ];
        respond(greetings[Math.floor(Math.random() * greetings.length)]);
      }
    },
  });

  registerAction('open_settings', {
    category: ActionCategory.UI,
    target: 'settings_panel',
    requiresConfirmation: false,
    handler: () => {
      useAndieStore.getState().setActiveNav('settings');
      respond('Settings opened.');
    },
  });

  registerAction('save_settings', {
    category: ActionCategory.UI,
    target: 'settings_persistence',
    requiresConfirmation: false,
    handler: () => {
      useAndieStore.getState().saveSettings();
      respond('Settings saved.');
    },
  });

  registerAction('go_home', {
    category: ActionCategory.UI,
    target: 'dashboard',
    requiresConfirmation: false,
    handler: () => {
      useAndieStore.getState().setActiveNav('home');
      respond('Returning to dashboard.');
    },
  });

  // ── Security Actions ────────────────────────────────
  registerAction('open_sentinel', {
    category: ActionCategory.SECURITY,
    target: 'sentinel_panel',
    requiresConfirmation: false,
    handler: () => {
      useAndieStore.getState().setActiveNav('sentinel');
      respond('Sentinel opened.');
    },
  });

  // ── System Actions ──────────────────────────────────
  registerAction('system_status', {
    category: ActionCategory.SYSTEM,
    target: 'health_report',
    requiresConfirmation: false,
    handler: () => {
      const { andie, val, sentinel } = useAndieStore.getState();
      const allOnline = andie.connected && val.connected && sentinel.connected;
      if (allOnline) {
        respond('All systems nominal. ANDIE online. V.A.L active. Sentinel standing by.');
      } else {
        respond('Warning: one or more modules offline. Check status panel for details.');
      }
    },
  });

  registerAction('tasks', {
    category: ActionCategory.SYSTEM,
    target: 'task_pipeline',
    requiresConfirmation: false,
    handler: (ctx) => {
      const text = ctx.normalizedText || '';
      if (/\b(new|create|add)\b/.test(text)) {
        const store = useAndieStore.getState();
        const id = `task-${Date.now()}`;
        store.addTask({ id, title: 'Voice-created task', status: 'pending', priority: 'normal', owner: 'ANDIE', progress: 0, time: 'now' });
        respond('New task created and queued.');
        return;
      }
      if (/\bstatus\b/.test(text)) {
        const { tasks } = useAndieStore.getState();
        const active = tasks.filter((t) => t.status === 'active').length;
        const pending = tasks.filter((t) => t.status === 'pending').length;
        const complete = tasks.filter((t) => t.status === 'complete').length;
        respond(`${active} active, ${pending} pending, ${complete} complete.`);
        return;
      }
      const { tasks } = useAndieStore.getState();
      if (tasks.length === 0) { respond('No tasks in the pipeline.'); return; }
      const summary = tasks.map((t) => `${t.title}: ${t.status}${t.progress != null ? ` at ${t.progress}%` : ''}`).join('. ');
      respond(summary);
    },
  });

  // ── Retrieval Actions ───────────────────────────────
  registerAction('retrieval', {
    category: ActionCategory.RETRIEVAL,
    target: 'trusted_source',
    requiresConfirmation: false,
    handler: async (ctx) => {
      const text = ctx.normalizedText || '';
      if (/\b(verify|check)\b.*\bsource\b/.test(text)) {
        const result = verifySource('https://developer.mozilla.org');
        if (result.trusted) {
          respond(`Source verified: ${result.label}. Trust level: ${result.trust}.`);
        } else {
          respond(`Source not verified. Trust level: ${result.trust}.`);
        }
        return;
      }
      if (/\bsearch\b.*\btrusted\b/.test(text)) {
        respond('Searching verified source…');
        const result = await fetchResource('https://developer.mozilla.org/en-US/docs/Web/API');
        if (result.success) {
          respond(`Retrieved from ${result.source}. Trust: ${result.trust}. ${result.snippet.slice(0, 120)}`);
        } else {
          respond(result.error);
        }
        return;
      }
      const last = getLastRetrieval();
      if (!last) { respond('No retrieval has been performed yet.'); return; }
      const age = Math.round((Date.now() - last.timestamp) / 1000);
      respond(`Last retrieval: ${last.source}. Trust: ${last.trust}. ${age} seconds ago.`);
    },
  });

  // ── Voice Actions ───────────────────────────────────
  registerAction('voice_control', {
    category: ActionCategory.VOICE,
    target: 'microphone',
    requiresConfirmation: false,
    handler: (ctx) => {
      const text = ctx.normalizedText || '';
      const store = useAndieStore.getState();
      if (/\b(stop|pause)\b.*\blistening\b/.test(text)) {
        respond('Going quiet.');
        stopListening();
        return;
      }
      if (/\b(start|begin|resume)\b.*\blistening\b/.test(text)) {
        respond('Listening.');
        return;
      }
      if (/\bmute\b/.test(text)) {
        store.setSetting('voiceEnabled', false);
        respond('Voice muted.');
        return;
      }
      if (/\b(enable|unmute)\b/.test(text)) {
        store.setSetting('voiceEnabled', true);
        respond('Voice enabled.');
        return;
      }
    },
  });

  // ── Social Actions ──────────────────────────────────
  registerAction('goodbye', {
    category: ActionCategory.UI,
    target: 'voice_response',
    requiresConfirmation: false,
    handler: () => respond('Standing by. Call when ready.'),
  });

  registerAction('thanks', {
    category: ActionCategory.UI,
    target: 'voice_response',
    requiresConfirmation: false,
    handler: () => respond('Acknowledged.'),
  });

  // ── Wake / Sleep Actions ────────────────────────────
  registerAction('wake_andie', {
    category: ActionCategory.SYSTEM,
    target: 'wake_controller',
    requiresConfirmation: false,
    handler: () => {
      useAndieStore.getState().setWakeMode('awake');
      respond('ANDIE awake. Listening.');
    },
  });

  registerAction('sleep_andie', {
    category: ActionCategory.SYSTEM,
    target: 'wake_controller',
    requiresConfirmation: false,
    handler: () => {
      useAndieStore.getState().setWakeMode('sleep');
      useAndieStore.getState().setStayAwake(false);
      respond('ANDIE sleeping.');
      stopListening();
    },
  });

  registerAction('stay_awake', {
    category: ActionCategory.SYSTEM,
    target: 'wake_controller',
    requiresConfirmation: false,
    handler: () => {
      const store = useAndieStore.getState();
      const next = !store.stayAwake;
      store.setStayAwake(next);
      if (next && store.wakeMode !== 'awake') store.setWakeMode('awake');
      respond(next ? 'Stay awake enabled.' : 'Stay awake disabled.');
    },
  });
}
