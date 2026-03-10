// ═══════════════════════════════════════════════════════════
// Learning Engine — Feedback Scoring + Memory Promotion
//
// Records user feedback (positive/negative) per interaction,
// aggregates intent scores, and promotes high-confidence
// patterns from short-term to long-term memory.
//
// Hooks into: memoryService (weights), persistentMemory (storage),
//             vocabularyEngine (Layer D promotion), vectorStore (indexing)
// ═══════════════════════════════════════════════════════════

import { recordHit, learnPhrase } from './memoryService';
import { storeShortTerm, storeLongTerm, boostConfidence, decayConfidence } from './persistentMemory';
import { indexDocument } from './vectorStore';

const FEEDBACK_STORAGE_KEY = 'andie-feedback-log';
const PROMOTION_THRESHOLD = 0.8;
const POSITIVE_BOOST = 0.15;
const NEGATIVE_PENALTY = 0.1;

// ─── Feedback Store ─────────────────────────────────────

function loadFeedback() {
  try {
    const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return { interactions: [], intentScores: {} };
}

let feedback = loadFeedback();

function saveFeedback() {
  if (feedback.interactions.length > 500) {
    feedback.interactions = feedback.interactions.slice(-500);
  }
  localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(feedback));
}

// ─── Record Feedback ────────────────────────────────────

export function recordFeedback(intentId, phrase, rating) {
  const entry = {
    intentId,
    phrase,
    rating,
    timestamp: Date.now(),
  };

  feedback.interactions.push(entry);

  // Update intent aggregate score
  if (!feedback.intentScores[intentId]) {
    feedback.intentScores[intentId] = { positive: 0, negative: 0, neutral: 0, total: 0 };
  }
  const scores = feedback.intentScores[intentId];
  scores[rating]++;
  scores.total++;

  // Calculate confidence for this intent
  const confidence = scores.total > 0
    ? (scores.positive - scores.negative * 0.5) / scores.total
    : 0.5;

  // Store in short-term memory
  storeShortTerm(`feedback:${intentId}`, { phrase, rating, confidence }, {
    confidence: Math.max(0, Math.min(1, confidence)),
    tags: ['feedback', intentId, rating],
    source: 'learning',
  });

  // Boost/decay in persistent memory
  if (rating === 'positive') {
    boostConfidence(`intent:${intentId}`, POSITIVE_BOOST);
    recordHit(phrase, intentId);
  } else if (rating === 'negative') {
    decayConfidence(`intent:${intentId}`, NEGATIVE_PENALTY);
  }

  // Check for promotion
  if (confidence >= PROMOTION_THRESHOLD && scores.total >= 3) {
    promoteToLongTerm(intentId, phrase, confidence);
  }

  saveFeedback();
  console.log(`[Learning] Feedback: ${intentId} → ${rating} (confidence: ${confidence.toFixed(2)})`);
  return { intentId, rating, confidence };
}

// ─── Memory Promotion ───────────────────────────────────

function promoteToLongTerm(intentId, phrase, confidence) {
  storeLongTerm(`intent:${intentId}`, {
    phrase,
    intentId,
    promotedAt: Date.now(),
    feedbackConfidence: confidence,
  }, {
    confidence,
    tags: ['promoted', 'intent', intentId],
    source: 'learning_engine',
    requireApproval: true,
  });

  indexDocument(`${phrase} maps to ${intentId}`, {
    type: 'learned_intent',
    intentId,
    phrase,
  });

  learnPhrase(phrase, intentId);
  console.log(`[Learning] Promoted: "${phrase}" → ${intentId} (confidence: ${confidence.toFixed(2)})`);
}

// ─── Intent Score API ───────────────────────────────────

export function getIntentScore(intentId) {
  return feedback.intentScores[intentId] || { positive: 0, negative: 0, neutral: 0, total: 0 };
}

export function getAllIntentScores() {
  return { ...feedback.intentScores };
}

export function getIntentConfidence(intentId) {
  const scores = feedback.intentScores[intentId];
  if (!scores || scores.total === 0) return 0.5;
  return Math.max(0, Math.min(1, (scores.positive - scores.negative * 0.5) / scores.total));
}

// ─── Recent Feedback ────────────────────────────────────

export function getRecentFeedback(limit = 20) {
  return feedback.interactions.slice(-limit);
}

// ─── Stats ──────────────────────────────────────────────

export function getLearningStats() {
  const total = feedback.interactions.length;
  const positive = feedback.interactions.filter((i) => i.rating === 'positive').length;
  const negative = feedback.interactions.filter((i) => i.rating === 'negative').length;
  const intentsTracked = Object.keys(feedback.intentScores).length;

  return {
    totalInteractions: total,
    positiveRate: total > 0 ? positive / total : 0,
    negativeRate: total > 0 ? negative / total : 0,
    intentsTracked,
    promotionThreshold: PROMOTION_THRESHOLD,
  };
}

export function clearFeedback() {
  feedback = { interactions: [], intentScores: {} };
  localStorage.removeItem(FEEDBACK_STORAGE_KEY);
}
