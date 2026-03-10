// ═══════════════════════════════════════════════════════════
// Vector Store — Semantic Retrieval via TF-IDF Embeddings
//
// Browser-compatible vector search without external dependencies.
// Uses TF-IDF term weighting + cosine similarity for retrieval.
//
// Flow: index document → tokenize → compute TF-IDF vector →
//       query → embed → cosine similarity → ranked results
// ═══════════════════════════════════════════════════════════

const VECTOR_STORAGE_KEY = 'andie-vector-store';

// Stop words to exclude from vectors
const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'should',
  'could', 'may', 'might', 'shall', 'can', 'and', 'or', 'but', 'if',
  'then', 'else', 'when', 'at', 'by', 'for', 'with', 'about', 'to',
  'from', 'in', 'on', 'of', 'it', 'this', 'that', 'i', 'you', 'he',
  'she', 'we', 'they', 'me', 'him', 'her', 'us', 'them', 'my', 'your',
  'his', 'its', 'our', 'their', 'what', 'which', 'who', 'how', 'not', 'no',
]);

// ─── Document Store ──────────────────────────────────────
let documents = [];   // { id, text, tokens, vector, metadata, createdAt }
let idf = {};         // term → IDF score
let vocabulary = new Set();

function loadStore() {
  try {
    const raw = localStorage.getItem(VECTOR_STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      documents = data.documents || [];
      rebuildIDF();
      return;
    }
  } catch { /* ignore corrupt data */ }
  documents = [];
}

function saveStore() {
  localStorage.setItem(VECTOR_STORAGE_KEY, JSON.stringify({
    documents: documents.map(({ id, text, tokens, metadata, createdAt }) =>
      ({ id, text, tokens, metadata, createdAt })),
  }));
}

loadStore();

// ─── Tokenization ───────────────────────────────────────

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

// ─── TF Computation ────────────────────────────────────

function computeTF(tokens) {
  const tf = {};
  for (const t of tokens) {
    tf[t] = (tf[t] || 0) + 1;
  }
  const len = tokens.length || 1;
  for (const t in tf) tf[t] /= len;
  return tf;
}

// ─── IDF Rebuild ────────────────────────────────────────

function rebuildIDF() {
  const N = documents.length || 1;
  const docFreq = {};
  vocabulary = new Set();

  for (const doc of documents) {
    if (!doc.tokens) doc.tokens = tokenize(doc.text);
    const seen = new Set(doc.tokens);
    for (const t of seen) {
      docFreq[t] = (docFreq[t] || 0) + 1;
      vocabulary.add(t);
    }
  }

  idf = {};
  for (const t of vocabulary) {
    idf[t] = Math.log((N + 1) / (docFreq[t] + 1)) + 1; // smooth IDF
  }

  // Recompute all document vectors
  for (const doc of documents) {
    doc.vector = computeVector(doc.tokens);
  }
}

// ─── TF-IDF Vector ──────────────────────────────────────

function computeVector(tokens) {
  const tf = computeTF(tokens);
  const vec = {};
  for (const t in tf) {
    vec[t] = tf[t] * (idf[t] || 1);
  }
  return vec;
}

// ─── Cosine Similarity ──────────────────────────────────

function cosineSimilarity(vecA, vecB) {
  let dot = 0, magA = 0, magB = 0;

  for (const t in vecA) {
    magA += vecA[t] * vecA[t];
    if (vecB[t]) dot += vecA[t] * vecB[t];
  }
  for (const t in vecB) {
    magB += vecB[t] * vecB[t];
  }

  magA = Math.sqrt(magA);
  magB = Math.sqrt(magB);

  if (magA === 0 || magB === 0) return 0;
  return dot / (magA * magB);
}

// ─── Public API ─────────────────────────────────────────

export function indexDocument(text, metadata = {}) {
  const id = `vec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const tokens = tokenize(text);

  const doc = {
    id,
    text,
    tokens,
    vector: {},
    metadata,
    createdAt: Date.now(),
  };

  documents.push(doc);
  rebuildIDF();
  saveStore();

  console.log(`[Vector] Indexed: "${text.slice(0, 50)}…" (${tokens.length} tokens)`);
  return id;
}

export function query(text, topK = 5) {
  if (documents.length === 0) return [];

  const tokens = tokenize(text);
  const queryVec = computeVector(tokens);

  const scored = documents.map((doc) => ({
    id: doc.id,
    text: doc.text,
    metadata: doc.metadata,
    score: cosineSimilarity(queryVec, doc.vector),
  }));

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK).filter((r) => r.score > 0);
}

export function removeDocument(id) {
  const idx = documents.findIndex((d) => d.id === id);
  if (idx < 0) return false;
  documents.splice(idx, 1);
  rebuildIDF();
  saveStore();
  return true;
}

export function getDocumentCount() {
  return documents.length;
}

export function getVocabularySize() {
  return vocabulary.size;
}

export function clearVectorStore() {
  documents = [];
  idf = {};
  vocabulary = new Set();
  localStorage.removeItem(VECTOR_STORAGE_KEY);
}
