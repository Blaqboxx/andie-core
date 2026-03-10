// ═══════════════════════════════════════════════════════════
// Continuity Service — Conversational Context Memory
//
// Stores the last successful intent, target, and response
// so ANDIE can resolve follow-up pronouns and shortcuts.
//
// 12 Continuity Phrases:
//   Action:       save it, close it, run that, do it again
//   Reference:    open that, use that one, select the last one
//   Confirmation: yes do it, no cancel that
//   Correction:   not that one, the other one
//   Session:      continue
//
// Pipeline position:
//   handleCommand → continuityResolver → sentinelIntercept → vocabularyEngine
//
// Context expires after 60 seconds or 2 successful actions.
// ═══════════════════════════════════════════════════════════

// ─── Expiration Config ──────────────────────────────────
const CONTEXT_EXPIRY_MS = 60_000;  // 60 seconds
const CONTEXT_EXPIRY_ACTIONS = 2;  // after N successful actions

// ─── Conversational Memory ──────────────────────────────
const memory = {
  lastIntent: null,        // e.g. "open_settings"
  lastTarget: null,        // e.g. "settings"
  lastAction: null,        // e.g. "open"
  lastResponse: null,      // e.g. "Settings opened."
  lastPhrase: null,        // raw resolved phrase from last turn
  lastModule: null,        // e.g. "ui_navigation" (depth-2 context)
  previousTarget: null,    // target before lastTarget (for "the other one")
  pendingConfirmation: null, // { intent, target, phrase } awaiting yes/no
  timestamp: 0,            // when context was last set
  actionCount: 0,          // actions since context was set
};

// ─── Intent → Human Target Map ──────────────────────────
const INTENT_TARGETS = {
  open_settings: 'settings',
  save_settings: 'settings',
  open_sentinel: 'sentinel',
  system_status: 'system',
  tasks: 'tasks',
  retrieval: 'retrieval',
  voice_control: 'voice',
  go_home: 'dashboard',
  wake_andie: 'andie',
  sleep_andie: 'andie',
  stay_awake: 'andie',
};

// ─── Intent → Verb Map ──────────────────────────────────
const INTENT_VERBS = {
  open_settings: 'open',
  save_settings: 'save',
  open_sentinel: 'open',
  system_status: 'check',
  tasks: 'list',
  retrieval: 'retrieve',
  voice_control: 'control',
  go_home: 'open',
  wake_andie: 'wake',
  sleep_andie: 'sleep',
  stay_awake: 'lock',
};

// ─── Context Freshness Check ────────────────────────────

function isContextFresh() {
  if (!memory.lastTarget) return false;
  if (Date.now() - memory.timestamp > CONTEXT_EXPIRY_MS) {
    console.log('[Continuity] Context expired (time)');
    expireContext();
    return false;
  }
  if (memory.actionCount >= CONTEXT_EXPIRY_ACTIONS) {
    console.log('[Continuity] Context expired (action count)');
    expireContext();
    return false;
  }
  return true;
}

function expireContext() {
  memory.lastTarget = null;
  memory.lastAction = null;
  memory.previousTarget = null;
  memory.lastPhrase = null;
  memory.lastModule = null;
  // Keep lastIntent/lastResponse readable for telemetry
}

// ─── Shortcut Patterns ──────────────────────────────────
// 12 continuity phrases organized by category.

const SHORTCUTS = [
  // ── 1. Action Continuity ────────────────────────────
  {
    patterns: [/\bsave\s+it\b/, /\bsave\s+that\b/],
    resolve: (m) => m.lastTarget ? `save ${m.lastTarget}` : null,
  },
  {
    patterns: [/\bclose\s+it\b/, /\bclose\s+that\b/],
    resolve: (m) => m.lastTarget ? `close ${m.lastTarget}` : null,
  },
  {
    patterns: [/\brun\s+that\b/, /\brun\s+it\b/],
    resolve: (m) => m.lastTarget ? `run ${m.lastTarget}` : null,
  },
  {
    patterns: [/\bdo\s+it\s+again\b/, /\brepeat\s+that\b/],
    resolve: (m) => m.lastPhrase || null,
  },

  // ── 2. Reference Continuity ─────────────────────────
  {
    patterns: [/\bopen\s+that\b/, /\bopen\s+it\b/],
    resolve: (m) => m.lastTarget ? `open ${m.lastTarget}` : null,
  },
  {
    patterns: [/\buse\s+that\s+one\b/, /\buse\s+that\b/],
    resolve: (m) => m.lastTarget ? `use ${m.lastTarget}` : null,
  },
  {
    patterns: [/\bselect\s+the\s+last\s+one\b/, /\bthe\s+last\s+one\b/],
    resolve: (m) => m.lastTarget ? `select ${m.lastTarget}` : null,
  },

  // ── 3. Session Continuity ───────────────────────────
  {
    patterns: [/^continue$/, /\bcontinue\s+that\b/, /\bkeep\s+going\b/],
    resolve: (m) => m.lastPhrase || null,
  },

  // ── 4. Generic fallbacks ────────────────────────────
  {
    patterns: [/\bstop\s+that\b/, /\bstop\s+it\b/],
    resolve: (m) => m.lastTarget ? `stop ${m.lastTarget}` : null,
  },
  {
    patterns: [/\bshow\s+it\b/, /\bshow\s+that\b/],
    resolve: (m) => m.lastTarget ? `show ${m.lastTarget}` : null,
  },
  {
    patterns: [/\bcheck\s+it\b/, /\bcheck\s+that\b/],
    resolve: (m) => m.lastTarget ? `check ${m.lastTarget}` : null,
  },
];

// ── 5. Confirmation patterns (handled separately) ─────
const CONFIRM_YES = [/^yes$/, /\byes\s+do\s+it\b/, /\byes\s+please\b/, /\bconfirm\b/, /\bgo\s+ahead\b/, /\bdo\s+it\b/];
const CONFIRM_NO = [/^no$/, /\bno\s+cancel\s+that\b/, /\bcancel\s+that\b/, /\bcancel\b/, /\bstop\b/, /\bnever\s*mind\b/];

// ── 6. Correction patterns (handled separately) ──────
const CORRECTION_OTHER = [/\bthe\s+other\s+one\b/, /\bnot\s+that\s+one\b/, /\bthe\s+other\b/, /\bnot\s+that\b/];

// ─── Resolve ─────────────────────────────────────────────
// Called BEFORE sentinelIntercept and vocabularyEngine.
// Returns { text, wasResolved, type } where type indicates
// what kind of continuity was used.

export function continuityResolve(text) {
  const lower = text.toLowerCase().trim();

  // ── Confirmation handling ───────────────────────────
  if (memory.pendingConfirmation) {
    for (const p of CONFIRM_YES) {
      if (p.test(lower)) {
        const pending = memory.pendingConfirmation;
        memory.pendingConfirmation = null;
        console.log(`[Continuity] Confirmed: "${pending.phrase}"`);
        return { text: pending.phrase, wasResolved: true, type: 'confirmation' };
      }
    }
    for (const p of CONFIRM_NO) {
      if (p.test(lower)) {
        memory.pendingConfirmation = null;
        console.log('[Continuity] Cancelled pending confirmation');
        return { text: null, wasResolved: true, type: 'cancellation' };
      }
    }
  }

  // ── Correction: "the other one" / "not that one" ───
  for (const p of CORRECTION_OTHER) {
    if (p.test(lower) && memory.previousTarget) {
      const resolved = `${memory.lastAction || 'open'} ${memory.previousTarget}`;
      console.log(`[Continuity] Correction: "${lower}" → "${resolved}" (switching to ${memory.previousTarget})`);
      return { text: resolved, wasResolved: true, type: 'correction' };
    }
  }

  // ── Standard shortcut resolution ───────────────────
  if (!isContextFresh()) {
    return { text, wasResolved: false, type: null };
  }

  for (const shortcut of SHORTCUTS) {
    for (const pattern of shortcut.patterns) {
      if (pattern.test(lower)) {
        const resolved = shortcut.resolve(memory);
        if (resolved) {
          console.log(`[Continuity] "${lower}" → "${resolved}" (context: ${memory.lastTarget})`);
          return { text: resolved, wasResolved: true, type: 'shortcut' };
        }
      }
    }
  }

  return { text, wasResolved: false, type: null };
}

// ─── Clarification ───────────────────────────────────────
// Detects when an ambiguous shortcut could refer to multiple
// recent targets. Returns a clarification prompt or null.

export function checkClarification(text) {
  const lower = text.toLowerCase().trim();

  // Only trigger for shortcut-like phrases when we have both targets
  if (!memory.lastTarget || !memory.previousTarget) return null;
  if (memory.lastTarget === memory.previousTarget) return null;

  // Check if it's a generic pronoun phrase that could be ambiguous
  const ambiguousPatterns = [/\bsave\s+it\b/, /\bopen\s+that\b/, /\bclose\s+it\b/, /\brun\s+that\b/];
  for (const p of ambiguousPatterns) {
    if (p.test(lower)) {
      return {
        ambiguous: true,
        options: [memory.lastTarget, memory.previousTarget],
        prompt: `Do you mean ${memory.lastTarget} or ${memory.previousTarget}?`,
      };
    }
  }

  return null;
}

// ─── Set Pending Confirmation ────────────────────────────

export function setPendingConfirmation(intent, target, phrase) {
  memory.pendingConfirmation = { intent, target, phrase };
  console.log(`[Continuity] Pending confirmation set: ${intent} → ${target}`);
}

export function hasPendingConfirmation() {
  return memory.pendingConfirmation != null;
}

// ─── Update ──────────────────────────────────────────────
// Called AFTER a successful action executes.

export function continuityUpdate(intentId, response, resolvedPhrase, category) {
  // Shift previous target (for "the other one")
  if (memory.lastTarget) {
    const newTarget = INTENT_TARGETS[intentId] || extractTarget(intentId);
    if (newTarget && newTarget !== memory.lastTarget) {
      memory.previousTarget = memory.lastTarget;
    }
  }

  memory.lastIntent = intentId;
  memory.lastTarget = INTENT_TARGETS[intentId] || extractTarget(intentId);
  memory.lastAction = INTENT_VERBS[intentId] || extractVerb(intentId);
  memory.lastResponse = response;
  if (resolvedPhrase) memory.lastPhrase = resolvedPhrase;
  memory.lastModule = category || null;
  memory.timestamp = Date.now();
  memory.actionCount = 0;  // reset on new context

  console.log(`[Continuity] Updated: intent=${intentId}, target=${memory.lastTarget}, prev=${memory.previousTarget}`);
}

// Called to increment the action counter (ages context)
export function continuityTick() {
  memory.actionCount++;
}

// Fallback: derive target from intent id (open_settings → settings)
function extractTarget(intentId) {
  if (!intentId) return null;
  const parts = intentId.split('_');
  return parts.length > 1 ? parts.slice(1).join(' ') : intentId;
}

// Fallback: derive verb from intent id (open_settings → open)
function extractVerb(intentId) {
  if (!intentId) return null;
  return intentId.split('_')[0] || null;
}

// ─── Getters ─────────────────────────────────────────────

export function getContinuityMemory() {
  return { ...memory };
}

export function getContinuityTarget() {
  return memory.lastTarget;
}

export function getLastResolvedPhrase() {
  return memory.lastPhrase;
}

export function resetContinuity() {
  memory.lastIntent = null;
  memory.lastTarget = null;
  memory.lastAction = null;
  memory.lastResponse = null;
  memory.lastPhrase = null;
  memory.lastModule = null;
  memory.previousTarget = null;
  memory.pendingConfirmation = null;
  memory.timestamp = 0;
  memory.actionCount = 0;
}
