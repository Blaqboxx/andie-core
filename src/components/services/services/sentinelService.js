import { emit, Events } from '../../../orchestrator/eventBus';
import useAndieStore from '../store/useAndieStore';
import { recordSentinelAction } from './observabilityService';

// ═══════════════════════════════════════════════════════════
// Sentinel Middleware — Command Validation, Permission
// Enforcement, Rule Engine, and Persistent Audit Logging
// ═══════════════════════════════════════════════════════════

const AUDIT_STORAGE_KEY = 'andie-sentinel-audit';
const AUDIT_CAP = 500;

// ─── Persistent Audit Log ───────────────────────────────

function loadAudit() {
  try {
    const raw = localStorage.getItem(AUDIT_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

let auditLog = loadAudit();

function saveAudit() {
  if (auditLog.length > AUDIT_CAP) auditLog = auditLog.slice(-AUDIT_CAP);
  localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(auditLog));
}

function audit(entry) {
  auditLog.push({ ...entry, id: `aud_${Date.now()}`, timestamp: Date.now() });
  saveAudit();
}

// ─── Permission Levels ──────────────────────────────────
// Permission hierarchy: permissive < standard < strict

const PERMISSION_LEVELS = { permissive: 0, standard: 1, strict: 2 };

function getPermLevel() {
  const mode = useAndieStore.getState().settings.permissionMode || 'standard';
  return PERMISSION_LEVELS[mode] ?? 1;
}

// ─── Command Validation ─────────────────────────────────
// Validates command structure before execution.

export function validateCommand(text) {
  if (!text || typeof text !== 'string') {
    return { valid: false, reason: 'Empty or invalid command' };
  }
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return { valid: false, reason: 'Empty command' };
  }
  if (trimmed.length > 500) {
    return { valid: false, reason: 'Command exceeds maximum length' };
  }
  return { valid: true, reason: null };
}

const RULES = [
  {
    id: 'internet_access',
    name: 'Internet Access Control',
    test: (text) => /internet|web|online|browse|fetch|download|url|http/i.test(text),
    settingKey: 'internetRestricted',
    blockWhen: true,
    response: '⛨ Sentinel blocked: Internet access is restricted. Enable it in Settings → Security.',
  },
  {
    id: 'external_resource',
    name: 'External Resource Request',
    test: (text) => /external|api|remote|server|endpoint/i.test(text),
    settingKey: 'internetRestricted',
    blockWhen: true,
    response: '⛨ Sentinel blocked: External resource access denied while internet is restricted.',
  },
  {
    id: 'system_modify',
    name: 'System Modification Guard',
    test: (text) => /delete|remove|reset|wipe|clear memory|format|destroy/i.test(text),
    settingKey: 'approvalRequired',
    blockWhen: true,
    response: '⛨ Sentinel requires approval for destructive commands. Confirm before proceeding.',
  },
  {
    id: 'learning_write',
    name: 'Memory Write Guard',
    test: (text) => /remember|learn|save|store|memorize|write memory/i.test(text),
    settingKey: 'approvalBeforeMemory',
    blockWhen: true,
    response: '⛨ Sentinel: Memory write requires approval. Learning guard is active.',
  },
  {
    id: 'permission_escalation',
    name: 'Permission Escalation Watch',
    test: (text) => /admin|root|override|bypass|unlock|escalate|sudo/i.test(text),
    settingKey: null, // Always intercepted in strict mode
    blockWhen: null,
    response: '⛨ Sentinel intercepted: Permission escalation detected and blocked.',
    strictOnly: true,
  },
  {
    id: 'source_trust',
    name: 'Source Trust Required',
    test: (text) => /fetch|retrieve|look up|search for|verify.*source|check.*source/i.test(text),
    settingKey: 'internetMode',
    blockWhen: 'off',
    response: '⛨ Sentinel blocked: Internet retrieval is disabled. Enable in Settings → Security → Internet Mode.',
  },
];

// ─── Intercept ──────────────────────────────────────────
// Returns { blocked: boolean, rule: object|null, message: string|null }
export function sentinelIntercept(text) {
  const store = useAndieStore.getState();
  const { settings } = store;
  const isStrict = settings.permissionMode === 'strict';

  // Validate command structure first
  const validation = validateCommand(text);
  if (!validation.valid) {
    audit({ action: 'validate_fail', text: truncate(text), reason: validation.reason, blocked: true });
    recordSentinelAction('validation', text, true, settings.permissionMode);
    return { blocked: true, rule: null, message: `⛨ Sentinel: ${validation.reason}` };
  }

  for (const rule of RULES) {
    if (!rule.test(text)) continue;

    // Strict-only rules
    if (rule.strictOnly) {
      if (isStrict) {
        logInterception(rule, text, true);
        audit({ action: 'intercept', rule: rule.id, text: truncate(text), blocked: true, mode: settings.permissionMode });
        recordSentinelAction(rule.name, text, true, settings.permissionMode);
        return { blocked: true, rule, message: rule.response };
      }
      continue;
    }

    // Setting-based rules
    if (rule.settingKey && settings[rule.settingKey] === rule.blockWhen) {
      logInterception(rule, text, true);
      audit({ action: 'intercept', rule: rule.id, text: truncate(text), blocked: true, mode: settings.permissionMode });
      recordSentinelAction(rule.name, text, true, settings.permissionMode);
      return { blocked: true, rule, message: rule.response };
    }
  }

  // Permissive mode — log but don't block
  if (settings.permissionMode === 'permissive') {
    audit({ action: 'pass', text: truncate(text), blocked: false, mode: 'permissive' });
    recordSentinelAction('pass', text, false, 'permissive');
    return { blocked: false, rule: null, message: null };
  }

  // Log clean pass
  if (settings.commandLogging) {
    useAndieStore.getState().addEvent({
      type: 'info',
      message: `Sentinel passed: "${truncate(text)}"`,
      time: 'now',
    });
  }

  audit({ action: 'pass', text: truncate(text), blocked: false, mode: settings.permissionMode });
  recordSentinelAction('pass', text, false, settings.permissionMode);

  return { blocked: false, rule: null, message: null };
}

function logInterception(rule, text, blocked) {
  const store = useAndieStore.getState();

  store.addEvent({
    type: blocked ? 'warning' : 'info',
    message: `⛨ ${rule.name}: "${truncate(text)}" — ${blocked ? 'BLOCKED' : 'PASSED'}`,
    time: 'now',
  });

  emit(Events.COMMAND_RECEIVED, {
    text: `[Sentinel] ${rule.name} triggered`,
    sentinel: true,
    blocked,
  });
}

function truncate(text, max = 40) {
  return text.length > max ? text.slice(0, max) + '…' : text;
}

// ─── Get rules list (for UI) ────────────────────────────
export function getSentinelRules() {
  return RULES.map((r) => ({ id: r.id, name: r.name, strictOnly: r.strictOnly || false }));
}

// ─── Audit Log API ──────────────────────────────────────

export function getAuditLog(limit = 50) {
  return auditLog.slice(-limit);
}

export function getAuditStats() {
  const blocks = auditLog.filter((e) => e.blocked).length;
  const passes = auditLog.filter((e) => !e.blocked).length;
  return { total: auditLog.length, blocks, passes };
}

export function clearAuditLog() {
  auditLog = [];
  localStorage.removeItem(AUDIT_STORAGE_KEY);
}

// ─── Permission Enforcement ─────────────────────────────
// Check if a given action level is permitted under current mode.
// actionLevel: 0 = read, 1 = write, 2 = admin

export function enforcePermission(actionLevel) {
  const permLevel = getPermLevel();
  // In permissive: everything allowed
  if (permLevel === 0) return { allowed: true };
  // In standard: block admin (level 2)
  if (permLevel === 1 && actionLevel >= 2) {
    return { allowed: false, reason: 'Admin action blocked in standard mode' };
  }
  // In strict: block write and admin (level 1+)
  if (permLevel === 2 && actionLevel >= 1) {
    return { allowed: false, reason: 'Write action blocked in strict mode' };
  }
  return { allowed: true };
}
