// ═══════════════════════════════════════════════════════════
// Response Router — Fast Layer + Deep Reasoning Layer
//
// Fast Layer:  Direct pattern match → instant response (<50ms)
// Deep Layer:  Multi-step decomposition → collected response
//
// Complexity classifier decides which path to take based on
// input length, question markers, and multi-intent signals.
// ═══════════════════════════════════════════════════════════

// ─── Complexity Classification ──────────────────────────

export function classifyComplexity(text) {
  const lower = text.toLowerCase().trim();
  const words = lower.split(/\s+/);
  let complexity = 0;

  if (words.length > 8) complexity += 0.3;
  if (words.length > 15) complexity += 0.2;

  if (/\b(why|how|explain|describe|compare|analyze|what if)\b/.test(lower)) complexity += 0.3;

  if (/\b(and then|after that|also|first|second|next)\b/.test(lower)) complexity += 0.3;

  if (/\b(if|unless|when|while|depending)\b/.test(lower)) complexity += 0.2;

  if (/\b(not|except|but not|without|instead)\b/.test(lower)) complexity += 0.1;

  return {
    score: Math.min(1, complexity),
    layer: complexity >= 0.5 ? 'deep' : 'fast',
    factors: {
      wordCount: words.length,
      hasQuestion: /\?/.test(lower) || /\b(why|how|what|when|where|who)\b/.test(lower),
      hasMultiStep: /\b(and then|after that|also|first|next)\b/.test(lower),
      hasConditional: /\b(if|unless|when|while)\b/.test(lower),
    },
  };
}

// ─── Fast Layer ─────────────────────────────────────────

export function fastResponse(text, processInput, context) {
  const start = performance.now();
  const result = processInput(text, context);
  const latency = Math.round(performance.now() - start);
  return { ...result, responseLayer: 'fast', latency };
}

// ─── Deep Layer ─────────────────────────────────────────

export function deepResponse(text, processInput, context) {
  const start = performance.now();

  const subCommands = decompose(text);

  if (subCommands.length <= 1) {
    const result = processInput(text, context);
    const latency = Math.round(performance.now() - start);
    return { ...result, responseLayer: 'deep', latency, decomposed: false };
  }

  const results = subCommands.map((sub) => processInput(sub, context));
  const matched = results.filter((r) => r.matched);
  const missed = results.filter((r) => !r.matched);
  const latency = Math.round(performance.now() - start);

  return {
    matched: matched.length > 0,
    responseLayer: 'deep',
    latency,
    decomposed: true,
    subResults: results,
    summary: {
      total: subCommands.length,
      matched: matched.length,
      missed: missed.length,
    },
    ...(matched[0] || results[0]),
  };
}

// ─── Decomposition ──────────────────────────────────────

function decompose(text) {
  const parts = text
    .split(/\b(?:and then|then|after that|and also|and)\b/i)
    .map((s) => s.trim())
    .filter(Boolean);

  return parts.length > 0 ? parts : [text];
}

// ─── Route ──────────────────────────────────────────────
// Main entry: classifies and dispatches to the right layer.

export function routeResponse(text, processInput, context = {}) {
  const classification = classifyComplexity(text);

  if (classification.layer === 'deep') {
    return { ...deepResponse(text, processInput, context), classification };
  }

  return { ...fastResponse(text, processInput, context), classification };
}
