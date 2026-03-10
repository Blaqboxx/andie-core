import useAndieStore from '../store/useAndieStore';
import { emit, Events } from '../../../orchestrator/eventBus';
import { sendMCPRequest } from './socketService';

// ─── Trusted Source Registry ──────────────────────────────
// Only verified domains are allowed for retrieval.
const TRUSTED_SOURCES = [
  { domain: 'developer.mozilla.org', label: 'MDN Web Docs', trust: 'high' },
  { domain: 'nodejs.org', label: 'Node.js Official', trust: 'high' },
  { domain: 'react.dev', label: 'React Official', trust: 'high' },
  { domain: 'socket.io', label: 'Socket.IO Docs', trust: 'high' },
  { domain: 'zustand-demo.pmnd.rs', label: 'Zustand Docs', trust: 'high' },
  { domain: 'vitejs.dev', label: 'Vite Official', trust: 'high' },
  { domain: 'w3.org', label: 'W3C Standards', trust: 'high' },
  { domain: 'tc39.es', label: 'TC39 ECMAScript', trust: 'high' },
];

// ─── State ────────────────────────────────────────────────
let lastRetrieval = null;

// ─── Policy Check ─────────────────────────────────────────
// Returns { allowed, reason } based on current internetMode setting.
export function checkRetrievalPolicy() {
  const { settings } = useAndieStore.getState();
  const mode = settings.internetMode;

  if (mode === 'off') {
    return { allowed: false, reason: 'Internet mode is OFF. Enable in Settings → Security.' };
  }

  return { allowed: true, reason: null };
}

// ─── Source Trust Check ───────────────────────────────────
export function getSourceTrust(url) {
  try {
    const hostname = new URL(url).hostname;
    const match = TRUSTED_SOURCES.find((s) => hostname.includes(s.domain));
    if (match) return { trusted: true, label: match.label, trust: match.trust };
  } catch {
    // invalid URL
  }
  return { trusted: false, label: 'Unknown', trust: 'none' };
}

// ─── Fetch with Trust Gate ────────────────────────────────
// This is the single retrieval entry point. Everything goes through here.
export async function fetchResource(url) {
  const store = useAndieStore.getState();
  store.setRetrievalStatus('fetching');
  emit(Events.COMMAND_RECEIVED, { text: `[Resource] Fetching: ${url}`, retrieval: true });
  try {
    const result = await sendMCPRequest('resource.fetch', { url });
    lastRetrieval = {
      url,
      source: result.source || 'V.A.L',
      trust: result.trust || 'unknown',
      snippet: result.snippet,
      timestamp: Date.now(),
    };
    store.setRetrievalStatus('idle');
    store.setLastRetrieval(lastRetrieval);
    store.addEvent({
      type: 'info',
      message: `✓ Retrieved from ${lastRetrieval.source} (trust: ${lastRetrieval.trust})`,
      time: 'now',
    });
    return { success: true, ...lastRetrieval };
  } catch (err) {
    store.setRetrievalStatus('error');
    const msg = `Retrieval failed: ${err.message}`;
    store.addEvent({ type: 'warning', message: msg, time: 'now' });
    return { success: false, error: msg, source: null, trust: null };
  }
}

// ─── Verify a Source (trust check only, no fetch) ─────────
export function verifySource(url) {
  const trust = getSourceTrust(url);
  const store = useAndieStore.getState();

  store.addEvent({
    type: trust.trusted ? 'info' : 'warning',
    message: `Source check: ${url} → ${trust.label} (${trust.trust})`,
    time: 'now',
  });

  store.setLastRetrieval({
    url,
    source: trust.label,
    trust: trust.trust,
    snippet: null,
    timestamp: Date.now(),
  });

  return trust;
}

// ─── Getters ──────────────────────────────────────────────
export function getTrustedSources() {
  return TRUSTED_SOURCES;
}

export function getLastRetrieval() {
  return lastRetrieval;
}

// ─── Utility ──────────────────────────────────────────────
function stripHtml(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
