// ═══════════════════════════════════════════════════════════
// Observability Service — Centralized Metrics Collection
//
// Tracks latency, memory events, sentinel actions, retrieval
// hits, and pipeline timing across all ANDIE subsystems.
//
// All components read from this service for the Observability Panel.
// ═══════════════════════════════════════════════════════════

const MAX_ENTRIES = 200;

const metrics = {
  // Pipeline latency log: { id, stage, latencyMs, timestamp }
  latency: [],

  // Memory events: { id, type, key, tier, confidence, timestamp }
  memoryEvents: [],

  // Sentinel actions: { id, rule, text, blocked, permissionMode, timestamp }
  sentinelActions: [],

  // Retrieval hits: { id, query, resultCount, topScore, source, timestamp }
  retrievalHits: [],

  // Tool executions: { id, toolId, success, latencyMs, timestamp }
  toolExecutions: [],

  // Response routing: { id, layer, latencyMs, decomposed, timestamp }
  responseRouting: [],

  // Counters
  counters: {
    voiceCommands: 0,
    toolCalls: 0,
    sentinelBlocks: 0,
    sentinelPasses: 0,
    memoryWrites: 0,
    memoryReads: 0,
    vectorQueries: 0,
    feedbackPositive: 0,
    feedbackNegative: 0,
    fastResponses: 0,
    deepResponses: 0,
  },
};

function _id() {
  return `obs_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
}

function push(arr, entry) {
  arr.push(entry);
  if (arr.length > MAX_ENTRIES) arr.shift();
}

// ─── Latency ────────────────────────────────────────────

export function recordLatency(stage, latencyMs) {
  push(metrics.latency, { id: _id(), stage, latencyMs, timestamp: Date.now() });
}

export function getLatencyLog(limit = 50) {
  return metrics.latency.slice(-limit);
}

export function getAverageLatency(stage) {
  const entries = stage
    ? metrics.latency.filter((e) => e.stage === stage)
    : metrics.latency;
  if (entries.length === 0) return 0;
  return entries.reduce((s, e) => s + e.latencyMs, 0) / entries.length;
}

// ─── Memory Events ──────────────────────────────────────

export function recordMemoryEvent(type, key, tier, confidence) {
  push(metrics.memoryEvents, { id: _id(), type, key, tier, confidence, timestamp: Date.now() });
  if (type === 'write') metrics.counters.memoryWrites++;
  if (type === 'read') metrics.counters.memoryReads++;
}

export function getMemoryEvents(limit = 50) {
  return metrics.memoryEvents.slice(-limit);
}

// ─── Sentinel Actions ───────────────────────────────────

export function recordSentinelAction(rule, text, blocked, permissionMode) {
  push(metrics.sentinelActions, { id: _id(), rule, text: text.slice(0, 60), blocked, permissionMode, timestamp: Date.now() });
  if (blocked) metrics.counters.sentinelBlocks++;
  else metrics.counters.sentinelPasses++;
}

export function getSentinelActions(limit = 50) {
  return metrics.sentinelActions.slice(-limit);
}

// ─── Retrieval Hits ─────────────────────────────────────

export function recordRetrievalHit(query, resultCount, topScore, source) {
  push(metrics.retrievalHits, { id: _id(), query: query.slice(0, 60), resultCount, topScore, source, timestamp: Date.now() });
  metrics.counters.vectorQueries++;
}

export function getRetrievalHits(limit = 50) {
  return metrics.retrievalHits.slice(-limit);
}

// ─── Tool Executions ────────────────────────────────────

export function recordToolExecution(toolId, success, latencyMs) {
  push(metrics.toolExecutions, { id: _id(), toolId, success, latencyMs, timestamp: Date.now() });
  metrics.counters.toolCalls++;
}

export function getToolExecutions(limit = 50) {
  return metrics.toolExecutions.slice(-limit);
}

// ─── Response Routing ───────────────────────────────────

export function recordResponseRoute(layer, latencyMs, decomposed) {
  push(metrics.responseRouting, { id: _id(), layer, latencyMs, decomposed, timestamp: Date.now() });
  if (layer === 'fast') metrics.counters.fastResponses++;
  if (layer === 'deep') metrics.counters.deepResponses++;
}

export function getResponseRouting(limit = 50) {
  return metrics.responseRouting.slice(-limit);
}

// ─── Feedback Counters ──────────────────────────────────

export function recordFeedbackEvent(rating) {
  if (rating === 'positive') metrics.counters.feedbackPositive++;
  if (rating === 'negative') metrics.counters.feedbackNegative++;
}

// ─── Voice Command Counter ──────────────────────────────

export function recordVoiceCommand() {
  metrics.counters.voiceCommands++;
}

// ─── Aggregate Stats ────────────────────────────────────

export function getCounters() {
  return { ...metrics.counters };
}

export function getObservabilitySummary() {
  return {
    counters: { ...metrics.counters },
    avgLatency: {
      pipeline: getAverageLatency('pipeline'),
      voice: getAverageLatency('voice'),
      tool: getAverageLatency('tool'),
      sentinel: getAverageLatency('sentinel'),
    },
    recentLatency: metrics.latency.slice(-10),
    recentMemory: metrics.memoryEvents.slice(-10),
    recentSentinel: metrics.sentinelActions.slice(-10),
    recentRetrieval: metrics.retrievalHits.slice(-10),
    recentTools: metrics.toolExecutions.slice(-10),
    recentRouting: metrics.responseRouting.slice(-10),
  };
}

export function resetObservability() {
  metrics.latency.length = 0;
  metrics.memoryEvents.length = 0;
  metrics.sentinelActions.length = 0;
  metrics.retrievalHits.length = 0;
  metrics.toolExecutions.length = 0;
  metrics.responseRouting.length = 0;
  Object.keys(metrics.counters).forEach((k) => { metrics.counters[k] = 0; });
}
