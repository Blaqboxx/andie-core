import { emit, Events } from '../../../orchestrator/eventBus';
import useAndieStore from '../store/useAndieStore';
import { sentinelIntercept } from './sentinelService';
import { verifySource, fetchResource, getLastRetrieval } from './resourceService';
import { processInput, getIntentIds } from '../engine/vocabularyEngine';
import { routeToTool, executeTool } from '../engine/toolRouter';
import { routeResponse, classifyComplexity } from '../engine/responseRouter';
import { recordLatency, recordResponseRoute, recordToolExecution, recordVoiceCommand } from './observabilityService';
import { recordFeedback } from '../engine/learningEngine';
import { registerCoreActions } from '../engine/actionRegistry';
import { continuityResolve, continuityUpdate, continuityTick, checkClarification } from './continuityService';

import { emit, Events } from '../../../orchestrator/eventBus';
import useAndieStore from '../store/useAndieStore';
import { sentinelIntercept } from './sentinelService';
import { verifySource, fetchResource, getLastRetrieval } from './resourceService';
import { processInput, getIntentIds } from '../engine/vocabularyEngine';
import { routeToTool, executeTool } from '../engine/toolRouter';
import { routeResponse, classifyComplexity } from '../engine/responseRouter';
import { recordLatency, recordResponseRoute, recordToolExecution, recordVoiceCommand } from './observabilityService';
import { recordFeedback } from '../engine/learningEngine';
import { registerCoreActions } from '../engine/actionRegistry';
import { continuityResolve, continuityUpdate, continuityTick, checkClarification } from './continuityService';


// Web Speech API — browser-native voice recognition + synthesis
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

let recognition = null;
let silenceTimeout = null;


// ─── Watchdog Restart Tracking ──────────────────────────
const WATCHDOG_MAX_RESTARTS = 8;  // degrade threshold per wake cycle
let watchdogRestarts = 0;

export function getWatchdogRestarts() { return watchdogRestarts; }
export function resetWatchdogRestarts() { watchdogRestarts = 0; }

// ─── Speech Input (Listening) ───────────────────────────

export function startListening() {
  if (!SpeechRecognition) {
    console.warn('[V.A.L] Speech recognition not supported — use Chrome or Edge');
    useAndieStore.getState().addDialogue({ from: 'system', text: 'Speech recognition not supported. Use Chrome or Edge.' });
    return;
  }

  const store = useAndieStore.getState();

  recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.continuous = true;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  store.setOrbState('listening');
  store.addDialogue({ from: 'system', text: 'ANDIE listening…' });
  emit(Events.VOICE_INPUT, { action: 'start' });

  recognition.onresult = (event) => {
    // Grab the latest final result
    const last = event.results[event.results.length - 1];
    if (!last.isFinal) return;

    const text = last[0].transcript.toLowerCase().trim();
    const confidence = last[0].confidence;
    if (!text) return;

    // ─── Debug breadcrumb (visible in browser console) ───
    console.log('[V.A.L] Speech received:', text, '| confidence:', confidence);

    const store = useAndieStore.getState();
    store.setVoiceConfidence(text, confidence);
    store.setOrbState('processing');
    store.addDialogue({ from: 'user', text });
    console.log('[V.A.L] Dialogue updated, entries:', store.dialogue.length + 1);
    emit(Events.COMMAND_RECEIVED, { text, confidence });

    // Stop recognition before handling so speak() isn't fighting the mic
    if (recognition) {
      recognition.stop();
      recognition = null;
    }

    // Successful speech resets the watchdog counter
    watchdogRestarts = 0;



    handleCommand(text);
  };

  recognition.onerror = (event) => {
  export function startListening() {  
    const store = useAndieStore.getState();

    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      store.setOrbState('alert');
      store.addDialogue({ from: 'system', text: '⚠ Microphone access denied. Allow mic permission and try again.' });
    } else if (event.error === 'no-speech') {
      // Don't reset — continuous mode will keep listening
      store.addDialogue({ from: 'system', text: 'No speech detected — still listening…' });
    } else if (event.error === 'network') {
      store.setOrbState('alert');
      store.addDialogue({ from: 'system', text: '⚠ Network error — speech recognition requires internet in Chrome.' });
    } else {
      store.setOrbState('idle');
      store.addDialogue({ from: 'system', text: `Voice error: ${event.error}` });
    }
  };

  recognition.onend = () => {
    const { orbState, wakeMode, stayAwake } = useAndieStore.getState();

    // ─── Watchdog: auto-restart if ANDIE should still be listening ───
    // Web Speech API silently stops after silence — this keeps the mic alive.
    if ((wakeMode === 'awake' || stayAwake) && (orbState === 'listening' || orbState === 'idle')) {
      watchdogRestarts++;
      console.log(`[V.A.L] Watchdog restart #${watchdogRestarts}`);

      if (watchdogRestarts > WATCHDOG_MAX_RESTARTS) {
        console.warn('[V.A.L] Watchdog: too many restarts — pausing to protect browser engine.');
        useAndieStore.getState().setOrbState('alert');
        useAndieStore.getState().addDialogue({ from: 'system', text: '⚠ Mic restarted too often. Pausing to prevent browser degradation. Tap orb to resume.' });
        return;
      }

      setTimeout(() => startListening(), 300);
      return;
    }

    // Normal end — reset if we're still in listening (didn't transition via onresult)
    if (orbState === 'listening') {
      useAndieStore.getState().setOrbState('idle');
      useAndieStore.getState().addDialogue({ from: 'system', text: 'Stopped listening.' });
    }
  };

  try {
    recognition.start();
  } catch (err) {
    console.error('[V.A.L] Failed to start recognition:', err);
    store.setOrbState('alert');
    store.addDialogue({ from: 'system', text: `⚠ Mic failed to start: ${err.message}` });
    recognition = null;
  }
}

export function stopListening() {  
  if (recognition) {
    recognition.abort();
    recognition = null;
  }
  useAndieStore.getState().setOrbState('idle');
  emit(Events.VOICE_INPUT, { action: 'stop' });
}

// ─── Speech Output (Speaking) ───────────────────────────

export function speak(text) {
  const store = useAndieStore.getState();
  const { voiceEnabled, speechSpeed, speechVolume } = store.settings;

  // If voice is disabled, still log but don't speak
  if (!voiceEnabled) return;

  store.setOrbState('speaking');

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = speechSpeed;
  utterance.pitch = 0.9;
  utterance.volume = speechVolume;

  utterance.onend = () => {
    useAndieStore.getState().setOrbState('idle');
  };

  utterance.onerror = () => {
    useAndieStore.getState().setOrbState('idle');
  };

  window.speechSynthesis.speak(utterance);
}

// ─── Vocabulary Engine Integration ───────────────────────
// Architecture: phrase → intent → action (via engine pipeline)
// Engine handles: normalization, 4 language layers, self-correction.

let engineInitialized = false;

function initEngine() {
  if (engineInitialized) return;
  registerCoreActions({
    useAndieStore,
    speak,
    startListening,
    stopListening,
    verifySource,
    fetchResource,
    getLastRetrieval,
    respond,
  });
  engineInitialized = true;
  console.log('[V.A.L] Vocabulary Engine initialized — actions registered.');
}

  export function getRegisteredCommands() {  
  initEngine();
  return getIntentIds().map((id) => id.replace(/_/g, ' '));
}

function handleCommand(rawText) {
  initEngine();
  const pipelineStart = performance.now();
  recordVoiceCommand();

  // ─── Wake gate ──────────────────────────────────────
  const { wakeMode, stayAwake } = useAndieStore.getState();
  if (wakeMode !== 'awake' && !stayAwake) {
    // Asleep — only respond to wake phrases
    const normalized = rawText.toLowerCase().trim()
      .replace(/\bandy\b/g, 'andie')
      .replace(/\bandi\b/g, 'andie');
    if (/\b(hello|hi|hey|wake|activate)\b.*\bandie\b/.test(normalized) ||
        /\bgood (morning|evening|afternoon)\b.*\bandie\b/.test(normalized)) {
      useAndieStore.getState().setWakeMode('awake');
      respond('ANDIE awake. Listening.');
      return;
    }
    // Ignore all other input while asleep
    return;
  }

  // ─── Continuity resolver: resolve follow-up pronouns ──
  const continuity = continuityResolve(rawText);
  if (continuity.type === 'cancellation') {
    respond('Cancelled.');
    return;
  }
  let resolvedText = continuity.text;
  if (!resolvedText) return;
  if (continuity.wasResolved) {
    useAndieStore.getState().patch({ lastResolvedPhrase: resolvedText });
  } else {
    useAndieStore.getState().patch({ lastResolvedPhrase: null });
  }

  // ─── Preference Learning: Preferred Target Bias ────
  // If ambiguous phrase, check for preferred target and boost confidence
  // (e.g., "save it" → settings if user prefers)
  import { getPreferredTarget, recordPreferredTarget } from '../engine/memoryService';
  let preferenceBias = null;
  let biasSource = null;
  const ambiguousPhrases = ['save it', 'open that', 'close it', 'run that'];
  const phraseKey = rawText.toLowerCase().trim();
  if (ambiguousPhrases.includes(phraseKey)) {
    const pref = getPreferredTarget(phraseKey);
    if (pref && pref.target && pref.hitCount >= 3) {
      // If user has a strong preference, bias toward it
      if (resolvedText.endsWith(pref.target)) {
        preferenceBias = pref.target;
        biasSource = 'repeated user pattern';
        // Optionally, boost confidence in vocabularyEngine (simulate here)
        // This could be passed as context to processInput if needed
      }
    }
  }

  // ─── Clarification arbitration (elite behaviors) ────
  // 1. Ambiguous pronoun (multiple targets)
  const clarification = checkClarification(rawText);
  if (clarification && clarification.ambiguous && !continuity.wasResolved) {
    // If user has a strong preference, auto-select it instead of prompting
    if (preferenceBias) {
      resolvedText = `${continuity.type === 'shortcut' ? continuity.text.split(' ')[0] : 'open'} ${preferenceBias}`;
      useAndieStore.getState().patch({ lastResolvedPhrase: resolvedText });
      respond(`(Preference) Interpreted as: ${resolvedText}`);
      // Record this as a hit for preference learning
      recordPreferredTarget(phraseKey, preferenceBias);
      return;
    }
    respond(clarification.prompt);
    return;
  }

  // 2. Multiple candidates after list/search (simulate: if last response was a list, ask which one)
  const store = useAndieStore.getState();
  if (store.lastResponseLayer === 'list' && /\b(that|it|one)\b/.test(rawText) && Array.isArray(store.lastCandidates) && store.lastCandidates.length > 1) {
    const options = store.lastCandidates.slice(0, 3).join(', ') + (store.lastCandidates.length > 3 ? ', ...' : '');
    respond(`Which one did you mean? Options: ${options}`);
    return;
  }

  // 3. Low-confidence intent (simulate: if confidence < 0.5)
  if (store.lastConfidence !== undefined && store.lastConfidence < 0.5) {
    respond("I'm not sure what you meant. Can you rephrase or clarify?");
    return;
  }

  // 4. Destructive/irreversible actions (simulate: if resolvedText contains 'delete' or 'reset')
  if (/\b(delete|reset|remove|erase|send)\b/.test(resolvedText)) {
    respond(`Are you sure you want to ${resolvedText}? Please say 'yes' to confirm or 'no' to cancel.`);
    return;
  }

  // 5. Fallback: if nothing matches, but intent is unclear
  if (!continuity.wasResolved && !resolvedText) {
    respond("I couldn't resolve your request. Can you clarify?");
    return;
  }

  // ─── Sentinel interception ──────────────────────────
  const verdict = sentinelIntercept(resolvedText.toLowerCase().trim());
  if (verdict.blocked) {
    respond(verdict.message);
    return;
  }

  // ─── Tool Routing ──────────────────────────────────
  const toolMatch = routeToTool(resolvedText);
  if (toolMatch.matched) {
    const toolStart = performance.now();
    executeTool(toolMatch.toolId, { text: resolvedText }).then((result) => {
      recordToolExecution(toolMatch.toolId, result.success, performance.now() - toolStart);
      respond(result.success ? String(result.result) : 'Tool error.');
      recordLatency('tool', performance.now() - toolStart);
      useAndieStore.getState().patch({ lastResponseLayer: 'fast', lastPipelineLatency: performance.now() - pipelineStart });
      recordResponseRoute('fast', performance.now() - pipelineStart, false);
    });
    return;
  }

  // ─── Response Routing (fast/deep) ──────────────────
  const { operatingMode } = useAndieStore.getState();
  const confidence = useAndieStore.getState().lastConfidence || 0;
  // Preferred command style learning (alias auto-promotion)
  import { recordHit, learnPhrase, getLearnedPhrases } from '../engine/memoryService';
  let aliasLearned = null;
  let lastIntentForSequence = useAndieStore.getState().lastIntent;
  const response = routeResponse(resolvedText, (input, context) => {
    const result = processInput(input, { confidence, mode: operatingMode });
    if (result.matched) {
      useAndieStore.getState().patch({ lastIntent: result.intent });
      continuityUpdate(result.intent, null, input, result.result?.action_type);
      continuityTick();
      if (preferenceBias) {
        // Record this as a hit for preference learning
        recordPreferredTarget(phraseKey, preferenceBias);
      }
      // --- Alias learning: if user uses a non-core phrase for a known intent repeatedly, auto-promote as alias ---
      recordHit(rawText, result.intent);
      const hitCount = getPhraseWeight ? getPhraseWeight(rawText) : 0;
      const learned = getLearnedPhrases();
      if (hitCount >= 3 && !learned[rawText.toLowerCase().trim()]) {
        learnPhrase(rawText, result.intent);
        aliasLearned = result.intent;
      }
      // --- Module sequence learning: record likely next intent ---
      if (lastIntentForSequence && lastIntentForSequence !== result.intent) {
        import { recordNextIntent } from '../engine/memoryService';
        recordNextIntent(lastIntentForSequence, result.intent);
      }
      if (result.arbitration) {
        console.log(
          `[V.A.L] Arbitration: ${result.arbitration.winner} (${result.arbitration.winnerScore.toFixed(2)})` +
          (result.arbitration.runnerUp ? ` vs ${result.arbitration.runnerUp} (${result.arbitration.runnerUpScore.toFixed(2)})` : '') +
          ` out of ${result.arbitration.totalCandidates}`
        );
      }
      // Feedback integration: auto-record positive feedback for matched intent
      recordFeedback(result.intent, input, 'positive');
    } else {
      useAndieStore.getState().patch({ lastIntent: null });
      const hint = result.selfCorrection?.closestMatch
        ? ` Closest known intent: ${result.selfCorrection.closestMatch.replace(/_/g, ' ')}.`
        : '';
      respond(`I heard you, but I do not yet have an action for that phrase.${hint}`);
      // Feedback: negative for no match
      recordFeedback('unknown', input, 'negative');
    }
  }, {});
  // Record response route and latency
  const layer = response.classification?.layer || null;
  const latency = performance.now() - pipelineStart;
  // Predict next likely intent for telemetry
  import { getLikelyNextIntent } from '../engine/memoryService';
  const likelyNextIntent = getLikelyNextIntent(useAndieStore.getState().lastIntent);
  useAndieStore.getState().patch({ lastResponseLayer: layer, lastPipelineLatency: latency, preferenceBias, biasSource, aliasLearned, likelyNextIntent });
  recordLatency('pipeline', latency);
  recordResponseRoute(layer, latency, response.classification?.layer === 'deep' && response.decomposed);
}

function respond(text) {
  const store = useAndieStore.getState();
  store.addDialogue({ from: 'andie', text });
  console.log('[V.A.L] Response:', text);
  store.patch({ andieResponse: text, andieStatus: 'complete', lastAction: 'voice', timestamp: Date.now() });
  emit(Events.SYSTEM_RESPONSE, { from: 'ANDIE', text });

  // Update continuity with the response text
  const { lastIntent } = store;
  if (lastIntent) {
    continuityUpdate(lastIntent, text, null, null);
  }

  // Record latency for TTS/response (placeholder, can be improved)
  recordLatency('voice', 0);

  // ─── TTS sync: UI paints first, then speak ───
  requestAnimationFrame(() => speak(text));
}

// ─── Toggle (for mic button) ────────────────────────────

export function toggleVoice() {  
  const { orbState, wakeMode, stayAwake } = useAndieStore.getState();

  if (orbState === 'listening') {
    stopListening();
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

    return;
  }

  // ─── Race-condition guard: VoiceOrb cannot start mic while asleep ───
  // Single authority: voiceService obeys the store's wake state.
  if (wakeMode !== 'awake' && !stayAwake) {
    useAndieStore.getState().addDialogue({ from: 'system', text: 'Wake ANDIE first to enable voice.' });
    return;
  }

  if (orbState === 'idle') {
    startListening();
  }
  // If processing/speaking, ignore click
}
