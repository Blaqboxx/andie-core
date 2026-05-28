function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function asNumber(value, fallback = 0) {
  return Number.isFinite(value) ? value : fallback;
}

function asBoolean(value, fallback = false) {
  return typeof value === 'boolean' ? value : fallback;
}

function asString(value, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

function normalizeRun(run) {
  const item = asObject(run);
  const startedAt = asString(item.started_at || item.timestamp, new Date(0).toISOString());
  return {
    execution_id: asString(item.execution_id, ''),
    adapter_id: asString(item.adapter_id, 'unknown.adapter'),
    capability_id: asString(item.capability_id, 'unknown.capability'),
    policy_profile: asString(item.policy_profile, 'unknown'),
    lifecycle_state: asString(item.lifecycle_state, 'unknown'),
    confidence_score: asNumber(item.confidence_score, 0),
    confidence_trend: asString(item.confidence_trend, 'stable'),
    rollback_triggered: asBoolean(item.rollback_triggered, false),
    rollback_outcome: asString(item.rollback_outcome, ''),
    verification_result: asString(item.verification_result, 'pending'),
    started_at: startedAt,
    timestamp: startedAt,
  };
}

function normalizeTrustRow(row) {
  const item = asObject(row);
  return {
    adapter_id: asString(item.adapter_id, 'unknown.adapter'),
    reliability_score: asNumber(item.reliability_score, 0),
    governance_effectiveness_score: asNumber(item.governance_effectiveness_score, 0),
    autonomy_eligible: asBoolean(item.autonomy_eligible, false),
  };
}

export function normalizeSnapshot(raw) {
  const root = asObject(raw);
  const statusBar = asObject(root.status_bar);
  const navigation = asObject(root.navigation);
  const telemetryCenter = asObject(root.telemetry_center);
  const governanceCenter = asObject(root.governance_center);
  const governanceActive = asObject(governanceCenter.active);
  const overlayPatch = asObject(governanceCenter.overlay_patch_candidate);
  const trustCenter = asObject(root.trust_center);

  return {
    generated_at: asString(root.generated_at, new Date().toISOString()),
    status_bar: {
      active_profile: asString(statusBar.active_profile, 'unknown'),
      requires_immediate_tightening: asBoolean(statusBar.requires_immediate_tightening, false),
      watchlist_count: asNumber(statusBar.watchlist_count, 0),
      total_records: asNumber(statusBar.total_records, 0),
    },
    navigation: {
      sections: asArray(navigation.sections),
    },
    runs: asArray(root.runs).map(normalizeRun),
    replay_index: asObject(root.replay_index),
    telemetry_center: {
      risk_indicators: asObject(telemetryCenter.risk_indicators),
      by_confidence_trend: asObject(telemetryCenter.by_confidence_trend),
      confidence_bands: asObject(telemetryCenter.confidence_bands),
    },
    governance_center: {
      active: {
        profile: asString(governanceActive.profile, 'unknown'),
        watchlist_count: asNumber(governanceActive.watchlist_count, 0),
        requires_immediate_tightening: asBoolean(governanceActive.requires_immediate_tightening, false),
        suggestions: asArray(governanceActive.suggestions),
      },
      projections: asObject(governanceCenter.projections),
      overlay_patch_candidate: {
        profile: asString(overlayPatch.profile, asString(governanceActive.profile, 'unknown')),
        recommended_changes: asArray(overlayPatch.recommended_changes),
      },
    },
    trust_center: {
      average_reliability_score: asNumber(trustCenter.average_reliability_score, 0),
      average_governance_effectiveness: asNumber(trustCenter.average_governance_effectiveness, 0),
      autonomy_readiness: {
        ready: asNumber(asObject(trustCenter.autonomy_readiness).ready, 0),
        supervised: asNumber(asObject(trustCenter.autonomy_readiness).supervised, 0),
        constrained: asNumber(asObject(trustCenter.autonomy_readiness).constrained, 0),
      },
      adapter_rankings: asArray(trustCenter.adapter_rankings).map(normalizeTrustRow),
      top_adapters: asArray(trustCenter.top_adapters).map(normalizeTrustRow),
      watchlist_adapters: asArray(trustCenter.watchlist_adapters).map(normalizeTrustRow),
    },
    live_event_stream: asArray(root.live_event_stream),
  };
}
