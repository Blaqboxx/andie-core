// ═══════════════════════════════════════════════════════════
// Persistent Memory Layer — Short-Term + Long-Term Storage
//
// Short-term: in-memory ring buffer (100 entries, session-scoped)
// Long-term:  localStorage-backed store (approval-gated)
//
// Every memory has:
//   key, value, confidence (0–1), tags[], source, createdAt, accessCount
//
// Approval gate respects settings.approvalBeforeMemory.
// ═══════════════════════════════════════════════════════════

const LTM_STORAGE_KEY = 'andie-long-term-memory';
const SHORT_TERM_CAP = 100;

// ─── Short-term memory (session-scoped, in-memory only) ──
let shortTerm = [];

// ─── Long-term memory (persisted to localStorage) ────────
function loadLongTerm() {
  try {
    const raw = localStorage.getItem(LTM_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore corrupt data */ }
  return [];
}

let longTerm = loadLongTerm();

function saveLongTerm() {
  localStorage.setItem(LTM_STORAGE_KEY, JSON.stringify(longTerm));
}

// ─── Pending approvals queue ────────────────────────────
let pendingApprovals = [];

// ─── Create a memory entry ──────────────────────────────

function createEntry(key, value, { confidence = 0.5, tags = [], source = 'system' } = {}) {
  return {
    id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    key,
    value,
    confidence: Math.max(0, Math.min(1, confidence)),
    tags,
    source,
    createdAt: Date.now(),
    lastAccessed: Date.now(),
    accessCount: 0,
  };
}

// ─── Short-Term API ──────────────────────────────────────

export function storeShortTerm(key, value, opts) {
  const entry = createEntry(key, value, opts);
  shortTerm.push(entry);
  if (shortTerm.length > SHORT_TERM_CAP) shortTerm.shift();
  return entry;
}

export function getShortTerm(key) {
  const entry = shortTerm.findLast((e) => e.key === key);
  if (entry) {
    entry.lastAccessed = Date.now();
    entry.accessCount++;
  }
  return entry || null;
}

export function searchShortTerm(query) {
  const lower = query.toLowerCase();
  return shortTerm.filter(
    (e) =>
      e.key.toLowerCase().includes(lower) ||
      String(e.value).toLowerCase().includes(lower) ||
      e.tags.some((t) => t.toLowerCase().includes(lower)),
  );
}

export function getRecentShortTerm(limit = 10) {
  return shortTerm.slice(-limit);
}

// ─── Long-Term API ──────────────────────────────────────

export function storeLongTerm(key, value, opts = {}) {
  if (opts.requireApproval !== false) {
    const pending = { ...createEntry(key, value, opts), status: 'pending' };
    pendingApprovals.push(pending);
    console.log(`[Memory] Pending approval: "${key}"`);
    return { approved: false, pending: true, entry: pending };
  }
  return commitLongTerm(key, value, opts);
}

export function commitLongTerm(key, value, opts = {}) {
  const idx = longTerm.findIndex((e) => e.key === key);
  const entry = createEntry(key, value, { ...opts, confidence: opts.confidence || 0.7 });

  if (idx >= 0) {
    entry.accessCount = longTerm[idx].accessCount;
    longTerm[idx] = entry;
  } else {
    longTerm.push(entry);
  }

  saveLongTerm();
  console.log(`[Memory] Long-term stored: "${key}" (confidence: ${entry.confidence})`);
  return { approved: true, pending: false, entry };
}

export function getLongTerm(key) {
  const entry = longTerm.find((e) => e.key === key);
  if (entry) {
    entry.lastAccessed = Date.now();
    entry.accessCount++;
    saveLongTerm();
  }
  return entry || null;
}

export function searchLongTerm(query) {
  const lower = query.toLowerCase();
  return longTerm.filter(
    (e) =>
      e.key.toLowerCase().includes(lower) ||
      String(e.value).toLowerCase().includes(lower) ||
      e.tags.some((t) => t.toLowerCase().includes(lower)),
  );
}

// ─── Approval Queue ─────────────────────────────────────

export function getPendingApprovals() {
  return [...pendingApprovals];
}

export function approveMemory(id) {
  const idx = pendingApprovals.findIndex((e) => e.id === id);
  if (idx < 0) return false;
  const entry = pendingApprovals.splice(idx, 1)[0];
  commitLongTerm(entry.key, entry.value, {
    confidence: entry.confidence,
    tags: entry.tags,
    source: entry.source,
    requireApproval: false,
  });
  return true;
}

export function rejectMemory(id) {
  const idx = pendingApprovals.findIndex((e) => e.id === id);
  if (idx < 0) return false;
  pendingApprovals.splice(idx, 1);
  return true;
}

// ─── Confidence API ─────────────────────────────────────

export function boostConfidence(key, amount = 0.1) {
  const entry = longTerm.find((e) => e.key === key);
  if (!entry) return null;
  entry.confidence = Math.min(1, entry.confidence + amount);
  saveLongTerm();
  return entry;
}

export function decayConfidence(key, amount = 0.05) {
  const entry = longTerm.find((e) => e.key === key);
  if (!entry) return null;
  entry.confidence = Math.max(0, entry.confidence - amount);
  if (entry.confidence <= 0) {
    longTerm.splice(longTerm.indexOf(entry), 1);
  }
  saveLongTerm();
  return entry;
}

// ─── Unified Retrieval ──────────────────────────────────
// Searches both tiers, scored by confidence + recency + access.

export function retrieve(query, limit = 5) {
  const stResults = searchShortTerm(query).map((e) => ({ ...e, tier: 'short' }));
  const ltResults = searchLongTerm(query).map((e) => ({ ...e, tier: 'long' }));

  const all = [...stResults, ...ltResults];
  const now = Date.now();

  all.forEach((e) => {
    const ageFactor = Math.max(0, 1 - (now - e.createdAt) / (24 * 60 * 60 * 1000));
    e._score = e.confidence * 0.5 + ageFactor * 0.3 + Math.min(e.accessCount * 0.02, 0.2);
  });

  all.sort((a, b) => b._score - a._score);
  return all.slice(0, limit);
}

// ─── Stats ──────────────────────────────────────────────

export function getMemoryStats() {
  return {
    shortTermCount: shortTerm.length,
    longTermCount: longTerm.length,
    pendingCount: pendingApprovals.length,
    avgConfidence:
      longTerm.length > 0
        ? longTerm.reduce((s, e) => s + e.confidence, 0) / longTerm.length
        : 0,
  };
}

export function clearAllPersistentMemory() {
  shortTerm = [];
  longTerm = [];
  pendingApprovals = [];
  localStorage.removeItem(LTM_STORAGE_KEY);
}
