// ──────────────────────────────────────────────────────────
// Memory Service — Session + Persistent + Weighted memory
// Drives vocabulary growth and self-correction.
// ──────────────────────────────────────────────────────────

const MEMORY_STORAGE_KEY = 'andie-vocab-memory';

// ─── Session Memory (cleared on reload) ──────────────────
let sessionMemory = {
  recentIntents: [],       // last N recognized intents
  failedInputs: [],        // unrecognized inputs this session
  corrections: [],         // { input, failedIntent, correctedTo }
};

// ═══════════════════════════════════════════════════════════
// Memory Service — Session + Persistent + Weighted memory
// Drives vocabulary growth and self-correction.
// ═══════════════════════════════════════════════════════════

const MEMORY_STORAGE_KEY = 'andie-vocab-memory';

// ─── Session Memory (cleared on reload) ──────────────────
let sessionMemory = {
  recentIntents: [],       // last N recognized intents
  failedInputs: [],        // unrecognized inputs this session
  corrections: [],         // { input, failedIntent, correctedTo }
};

// ─── Persistent Memory (localStorage) ────────────────────
  persistent.nextIntentMap[intent] = persistent.nextIntentMap[intent] || {}; 
  try {
    const raw = localStorage.getItem(MEMORY_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore corrupt data */ }
  return {
    learnedPhrases: {},    // { phrase: intentId } — user-taught aliases
    phraseWeights: {},     // { phrase: hitCount } — frequency tracking
    failLog: [],           // { input, timestamp, closestMatch }
    preferredTargets: {},  // { phrase: { target, hitCount } } — preferred target for ambiguous phrases
    nextIntentMap: {},     // { intentId: { nextIntentId: hitCount } } — preferred next action after each intent
  };
/** Record a module sequence: intent followed by nextIntent. */
export function recordNextIntent(intent, nextIntent) {
  if (!intent || !nextIntent) return;
  persistent.nextIntentMap[intent] = persistent.nextIntentMap[intent] || {};
  persistent.nextIntentMap[intent][nextIntent] = (persistent.nextIntentMap[intent][nextIntent] || 0) + 1;
  savePersistent();
}

/** Get the most likely next intent for a given intent. */
export function getLikelyNextIntent(intent) {
  const map = persistent.nextIntentMap[intent] || {};
  let max = 0, likely = null;
  for (const [next, count] of Object.entries(map)) {
    if (count > max) { max = count; likely = next; }
  }
  return likely;
}
}

let persistent = loadPersistent();
/** Record a preferred target for an ambiguous phrase. */
export function recordPreferredTarget(phrase, target) {
  const key = phrase.toLowerCase().trim();
  if (!persistent.preferredTargets[key]) {
    persistent.preferredTargets[key] = { target, hitCount: 1 };
  } else {
    if (persistent.preferredTargets[key].target === target) {
      persistent.preferredTargets[key].hitCount++;
    } else {
      // If user switches preference, reset count for new target
      persistent.preferredTargets[key] = { target, hitCount: 1 };
    }
  }
  savePersistent();
}

/** Get the preferred target for a phrase, if any. */
export function getPreferredTarget(phrase) {
  const key = phrase.toLowerCase().trim();
  return persistent.preferredTargets[key] || null;
}

function savePersistent() {
  localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(persistent));
}

// ─── Public API ──────────────────────────────────────────

/** Record a successful intent match. Increases weight for the phrase. */
export function recordHit(phrase, intentId) {
  // Session
  sessionMemory.recentIntents.push({ phrase, intentId, timestamp: Date.now() });
  if (sessionMemory.recentIntents.length > 50) sessionMemory.recentIntents.shift();

  // Weighted (persistent)
  const key = phrase.toLowerCase().trim();
  persistent.phraseWeights[key] = (persistent.phraseWeights[key] || 0) + 1;
  savePersistent();
}

// ─── Auto-Promotion Config ───────────────────────────────
// When the same unrecognized phrase with a closestMatch is seen
// this many times, it is automatically promoted to Layer D.
const AUTO_PROMOTE_THRESHOLD = 3;

/** Record a failed match. Logs for self-correction. Auto-promotes repeated misses. */
export function recordMiss(input, closestMatch) {
  const key = input.toLowerCase().trim();
  const entry = {
    input: key,
    closestMatch: closestMatch || null,
    timestamp: Date.now(),
    learnCandidate: !!closestMatch,
  };

  // Session
    let max = 0, likely = null; 

  // Persistent
  persistent.failLog.push(entry);
  if (persistent.failLog.length > 200) persistent.failLog = persistent.failLog.slice(-200);

  // ─── Auto-promote: repeated miss with same closestMatch → alias ──
  if (closestMatch) {
    persistent.missCount = persistent.missCount || {};
    const missKey = `${key}::${closestMatch}`;
    persistent.missCount[missKey] = (persistent.missCount[missKey] || 0) + 1;

    if (persistent.missCount[missKey] >= AUTO_PROMOTE_THRESHOLD && !persistent.learnedPhrases[key]) {
      persistent.learnedPhrases[key] = closestMatch;
      console.log(`[Memory] Auto-promoted "${key}" → ${closestMatch} (after ${persistent.missCount[missKey]} misses)`);
      entry.promoted = true;
    }
  }

  savePersistent();
  return entry;
}

/** Teach ANDIE a new phrase → intent mapping (Layer D — adaptive). */
export function learnPhrase(phrase, intentId) {
  const key = phrase.toLowerCase().trim();
  persistent.learnedPhrases[key] = intentId;
  savePersistent();
}

/** Remove a learned phrase. */
export function unlearnPhrase(phrase) {
  const key = phrase.toLowerCase().trim();
  delete persistent.learnedPhrases[key];
  savePersistent();
}

/** Get all learned phrases (Layer D vocabulary). */
export function getLearnedPhrases() {
  return { ...persistent.learnedPhrases };
}

/** Get phrase weight (how often a phrase has been used). */
export function getPhraseWeight(phrase) {
  return persistent.phraseWeights[phrase.toLowerCase().trim()] || 0;
}

/** Get all weights sorted by frequency descending. */
export function getTopPhrases(limit = 20) {
  return Object.entries(persistent.phraseWeights)
    .sort(([, a], [, b]) => b - a)
    .slice(0, limit)
    .map(([phrase, count]) => ({ phrase, count }));
}

/** Get recent fail log entries. */
export function getFailLog(limit = 20) {
  return persistent.failLog.slice(-limit);
}

/** Get session stats. */
export function getSessionStats() {
  return {
    totalRecognized: sessionMemory.recentIntents.length,
    totalFailed: sessionMemory.failedInputs.length,
    recentIntents: sessionMemory.recentIntents.slice(-10),
    recentFails: sessionMemory.failedInputs.slice(-10),
  };
}

/** Full memory snapshot for debugging / UI display. */
export function getMemorySnapshot() {
  return {
    session: { ...sessionMemory },
    persistent: {
      learnedPhrases: { ...persistent.learnedPhrases },
      phraseWeights: { ...persistent.phraseWeights },
      preferredTargets: { ...persistent.preferredTargets },
      failLogSize: persistent.failLog.length,
      recentFails: persistent.failLog.slice(-5),
    },
  };
}

/** Clear all memory (factory reset). */
export function clearAllMemory() {
  sessionMemory = { recentIntents: [], failedInputs: [], corrections: [] };
  persistent = { learnedPhrases: {}, phraseWeights: {}, failLog: [] };
  localStorage.removeItem(MEMORY_STORAGE_KEY);
}
