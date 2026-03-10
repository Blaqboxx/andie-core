// ═══════════════════════════════════════════════════════════
// Vocabulary Engine — ANDIE's Language Brain
//
// Pipeline: User Input → Normalize → Layer Lookup →
//           Intent Match → Context Check → Action Execution
//
// 4 Language Layers:
//   A — Core Vocabulary (daily operational words)
//   B — Functional Vocabulary (system behavior words)
//   C — Domain Vocabulary (project-specific terms)
//   D — Adaptive Vocabulary (learned through interaction)
//
// Operating Modes shape response behavior.
// Self-correction loop logs every miss for future learning.
// ═══════════════════════════════════════════════════════════

import { executeAction, getAllActions } from './actionRegistry';
import { recordHit, recordMiss, getLearnedPhrases, getPhraseWeight } from './memoryService';

// ─── Normalization ───────────────────────────────────────
// Runs BEFORE any layer lookup.

function normalize(text) {
  return text
    .toLowerCase()
    .replace(/\bandy\b/g, 'andie')
    .replace(/\bandi\b/g, 'andie')
    .replace(/\bandee\b/g, 'andie')
    .trim();
}

// ─── Language Layers ─────────────────────────────────────

// Layer A — Core operational vocabulary
const LAYER_A = new Set([
  'status', 'execute', 'analyze', 'confirm', 'detect', 'initiate',
  'open', 'close', 'show', 'hide', 'start', 'stop', 'check', 'report',
  'hello', 'hey', 'hi', 'goodbye', 'bye', 'thanks',
]);

// Layer B — Functional vocabulary (system behavior)
const LAYER_B = new Set([
  'authenticate', 'synchronize', 'calibrate', 'prioritize', 'delegate',
  'save', 'reset', 'configure', 'enable', 'disable', 'mute', 'unmute',
  'launch', 'create', 'add', 'remove', 'list', 'search', 'verify',
]);

// Layer C — Domain vocabulary (ANDIE ecosystem)
const LAYER_C = new Set([
  'orchestration', 'telemetry', 'inference', 'anomaly', 'protocol',
  'sentinel', 'andie', 'val', 'settings', 'dashboard', 'pipeline',
  'retrieval', 'trusted', 'source', 'task', 'security', 'preferences',
]);

// Layer D — Adaptive (loaded from memoryService at runtime)
function getLayerD() {
  return getLearnedPhrases(); // { phrase: intentId }
}

// ─── Operating Modes ─────────────────────────────────────
// Mode shapes response style AND which vocabulary layer is prioritized.

export const OperatingModes = {
  ENGINEER: 'engineer',
  EXECUTIVE: 'executive',
  CREATIVE: 'creative',
  SECURITY: 'security',
};

// ─── Intent Definitions ──────────────────────────────────
// phrase → intent → action
// Intents are the bridge between language and execution.
// Patterns tested in order; first match wins.

const INTENT_MAP = [
  // ─── 1. Greeting ────────────────────────────────────
  {
    id: 'greeting',
    category: 'ui_navigation',
    patterns: [
      /\b(hello|hi|hey)\b.*\bandie\b/,
      /\bgood (morning|evening|afternoon)\b.*\bandie\b/,
      /\bgood (morning|evening|afternoon)\b/,
      /\b(hello|hi|hey)\b/,
    ],
  },
  // ─── 2. Settings ───────────────────────────────────
  {
    id: 'open_settings',
    category: 'ui_navigation',
    patterns: [
      /\b(open|show|go to|launch|initialize)\b.*\b(settings|preferences|configuration|control panel)\b/,
      /\bsettings\b/,
      /\bpreferences\b/,
      /\b(access|initialize)\b.*\b(configuration|preferences)\b/,
    ],
  },
  // ─── 3. Sentinel ───────────────────────────────────
  {
    id: 'open_sentinel',
    category: 'security_action',
    patterns: [
      /\b(open|show|go to|launch)\b.*\bsentinel\b/,
      /\bsecurity\b.*\b(status|panel|check)\b/,
      /\bsentinel\b/,
      /\bscan\b.*\bpermissions\b/,
      /\bverify\b.*\bcredentials\b/,
    ],
  },
  // ─── 4. System Health ──────────────────────────────
  {
    id: 'system_status',
    category: 'system_action',
    patterns: [
      /\bsystem\b.*\b(status|health|check)\b/,
      /\b(check|status)\b.*\bsystem\b/,
      /\bstatus\b.*\breport\b/,
      /\bhow are\b.*\bsystem/,
      /\b(run|start)\b.*\bdiagnostics\b/,
      /\bhealth\b.*\breport\b/,
    ],
  },
  // ─── 5. Tasks ──────────────────────────────────────
  {
    id: 'tasks',
    category: 'system_action',
    patterns: [
      /\b(list|show)\b.*\btask/,
      /\btask\b.*\bstatus\b/,
      /\b(new|create|add)\b.*\btask\b/,
    ],
  },
  // ─── 6. Retrieval ──────────────────────────────────
  {
    id: 'retrieval',
    category: 'retrieval_action',
    patterns: [
      /\b(verify|check|retrieve)\b.*\bsource\b/,
      /\bsearch\b.*\btrusted\b/,
      /\b(latest|last)\b.*\bstatus\b/,
    ],
  },
  // ─── 7. Voice Control ─────────────────────────────
  {
    id: 'voice_control',
    category: 'voice_control',
    patterns: [
      /\b(stop|pause)\b.*\blistening\b/,
      /\b(start|begin|resume)\b.*\blistening\b/,
      /\bmute\b.*\bvoice\b/,
      /\b(enable|unmute)\b.*\bvoice\b/,
    ],
  },
  // ─── Bonus ─────────────────────────────────────────
  {
    id: 'save_settings',
    category: 'ui_navigation',
    patterns: [/\bsave\b.*\b(settings|config)\b/],
  },
  {
    id: 'go_home',
    category: 'ui_navigation',
    patterns: [/\b(go|back|return)\b.*\b(home|dashboard|main)\b/],
  },
  {
    id: 'goodbye',
    category: 'ui_navigation',
    patterns: [/\b(goodbye|bye|goodnight|see you|later)\b/],
  },
  {
    id: 'thanks',
    category: 'ui_navigation',
    patterns: [/\b(thanks|thank you|appreciate|good job)\b/],
  },
  // ─── Wake / Sleep ──────────────────────────────────
  {
    id: 'wake_andie',
    category: 'system_action',
    patterns: [
      /\b(wake|activate|wake up)\b.*\bandie\b/,
      /\bandie\b.*\b(wake|activate|wake up)\b/,
    ],
  },
  {
    id: 'sleep_andie',
    category: 'system_action',
    patterns: [
      /\b(sleep|shut down|go to sleep|standby|stand by)\b/,
      /\bandie\b.*\bsleep\b/,
    ],
  },
  {
    id: 'stay_awake',
    category: 'system_action',
    patterns: [
      /\bstay\b.*\bawake\b/,
      /\block\b.*\b(listening|awake)\b/,
      /\bkeep\b.*\b(listening|awake)\b/,
    ],
  },
];

// ─── Self-Correction: Find Closest Intent ────────────────
// When nothing matches, scan all patterns for partial overlap.

function findClosestIntent(text) {
  const words = text.split(/\s+/);
  let bestMatch = null;
  let bestScore = 0;

  for (const intent of INTENT_MAP) {
    // Score: count how many words from the input appear in any pattern source
    let score = 0;
    for (const word of words) {
      if (word.length < 3) continue; // skip tiny words
      // Check if word appears in any known vocabulary layer
      if (LAYER_A.has(word) || LAYER_B.has(word) || LAYER_C.has(word)) {
        score += 1;
      }
      // Check if any pattern could partially match this word
      for (const pattern of intent.patterns) {
        if (pattern.source.includes(word)) {
          score += 2;
          break;
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestMatch = intent.id;
    }
  }

  return bestScore >= 2 ? bestMatch : null;
}

// ─── Layer D Lookup ──────────────────────────────────────
// Check if the adaptive vocabulary has a direct phrase → intent mapping.

function checkAdaptiveLayer(text) {
  const learned = getLayerD();
  // Exact match on learned phrases
  if (learned[text]) return learned[text];
  // Check if text contains a learned phrase
  for (const [phrase, intentId] of Object.entries(learned)) {
    if (text.includes(phrase)) return intentId;
  }
  return null;
}

// ─── Intent Scoring ──────────────────────────────────────
// Scores a single intent against input text.
// Returns 0 (no match) or a positive score.
// Higher = stronger match. Factors:
//   - Pattern specificity (more regex tokens = more specific)
//   - Phrase weight from memory (frequently used = boosted)
//   - Vocabulary layer depth (word appears in A/B/C = extra signal)

function scoreIntent(intent, text) {
  let bestPatternScore = 0;

  for (const pattern of intent.patterns) {
    if (!pattern.test(text)) continue;

    // Base score: 1.0 for a match
    let score = 1.0;

    // Specificity bonus: longer pattern source = more specific regex
    const tokens = pattern.source.split(/[\\|().*+?{}^$[\]]/).filter(Boolean);
    score += Math.min(tokens.length * 0.1, 0.5);

    // Vocabulary layer bonus: count how many input words hit known layers
    const words = text.split(/\s+/);
    let layerHits = 0;
    for (const w of words) {
      if (w.length < 3) continue;
      if (LAYER_A.has(w) || LAYER_B.has(w) || LAYER_C.has(w)) layerHits++;
    }
    score += Math.min(layerHits * 0.1, 0.3);

    if (score > bestPatternScore) bestPatternScore = score;
  }

  if (bestPatternScore > 0) {
    // Memory weight bonus: phrases used often get a small boost
    const weight = getPhraseWeight(text);
    bestPatternScore += Math.min(weight * 0.02, 0.2);
  }

  return bestPatternScore;
}

// ═══════════════════════════════════════════════════════════
// MAIN PIPELINE — Confidence Arbitration
// User Input → Normalize → Layer D Check →
// Score ALL intents → Pick strongest → Action Execution
// ═══════════════════════════════════════════════════════════

export function processInput(rawText, context = {}) {
  const text = normalize(rawText);
  const confidence = context.confidence || 0;

  console.log(`[Engine] Pipeline start: "${text}" (confidence: ${(confidence * 100).toFixed(0)}%)`);

  // ─── Step 1: Layer D — Adaptive vocabulary ──────────
  const adaptiveMatch = checkAdaptiveLayer(text);
  if (adaptiveMatch) {
    console.log(`[Engine] Layer D match: ${adaptiveMatch}`);
    recordHit(text, adaptiveMatch);
    const result = executeAction(adaptiveMatch, { normalizedText: text, rawText, confidence, mode: context.mode });
    return { matched: true, intent: adaptiveMatch, source: 'layer_d', confidence, result };
  }

  // ─── Step 2: Score ALL intents (confidence arbitration) ─
  const candidates = [];
  for (const intent of INTENT_MAP) {
    const score = scoreIntent(intent, text);
    if (score > 0) {
      candidates.push({ intent, score });
    }
  }

  if (candidates.length > 0) {
    // Sort by score descending — strongest intent wins
    candidates.sort((a, b) => b.score - a.score);

    const winner = candidates[0];
    const runnerUp = candidates[1];

    console.log(
      `[Engine] Arbitration: ${candidates.length} candidates. ` +
      `Winner: ${winner.intent.id} (${winner.score.toFixed(2)})` +
      (runnerUp ? ` | Runner-up: ${runnerUp.intent.id} (${runnerUp.score.toFixed(2)})` : '')
    );

    recordHit(text, winner.intent.id);
    const result = executeAction(winner.intent.id, {
      normalizedText: text,
      rawText,
      confidence,
      mode: context.mode,
      arbitration: {
        winner: winner.intent.id,
        winnerScore: winner.score,
        runnerUp: runnerUp?.intent.id || null,
        runnerUpScore: runnerUp?.score || 0,
        totalCandidates: candidates.length,
      },
    });

    return {
      matched: true,
      intent: winner.intent.id,
      source: 'pattern',
      confidence,
      arbitration: {
        winner: winner.intent.id,
        winnerScore: winner.score,
        runnerUp: runnerUp?.intent.id || null,
        runnerUpScore: runnerUp?.score || 0,
        totalCandidates: candidates.length,
      },
      result,
    };
  }

  // ─── Step 3: Self-correction loop ──────────────────
  const closest = findClosestIntent(text);
  const missEntry = recordMiss(rawText, closest);

  console.log(`[Engine] No match. Closest: ${closest || 'none'}. Logged for learning.`);

  return {
    matched: false,
    intent: null,
    source: null,
    confidence,
    selfCorrection: {
      input: rawText,
      failedIntent: 'unknown',
      closestMatch: closest,
      learnCandidate: missEntry.learnCandidate,
    },
  };
}

// ─── Vocabulary Registry (for UI display) ────────────────
// Returns the live table: phrase → intent → action type → confidence

export function getVocabularyRegistry() {
  const registry = [];
  const actions = getAllActions();
  const actionsMap = new Map(actions.map((a) => [a.id, a]));

  for (const intent of INTENT_MAP) {
    const action = actionsMap.get(intent.id);
    // Extract readable phrases from patterns
    for (const pattern of intent.patterns) {
      // Convert regex to a human-readable representation
      const readable = pattern.source
        .replace(/\\b/g, '')
        .replace(/\(([^)]+)\)/g, '$1')
        .replace(/\|/g, ' / ')
        .replace(/\.\*/g, ' … ')
        .replace(/\?/g, '');

      registry.push({
        phrase: readable,
        intent: intent.id,
        action: action ? action.category : intent.category,
        target: action ? action.target : '—',
      });
    }
  }

  // Add Layer D (learned phrases)
  const learned = getLayerD();
  for (const [phrase, intentId] of Object.entries(learned)) {
    const action = actionsMap.get(intentId);
    registry.push({
      phrase,
      intent: intentId,
      action: action ? action.category : 'learned',
      target: action ? action.target : '—',
      learned: true,
    });
  }

  return registry;
}

// ─── Export intent list for backward compat ──────────────
export function getIntentIds() {
  return INTENT_MAP.map((i) => i.id);
}

export { normalize };
