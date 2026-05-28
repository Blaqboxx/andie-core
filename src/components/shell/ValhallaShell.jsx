import { useEffect, useMemo, useRef, useState } from 'react';
import StatusBar from './StatusBar';
import LeftNav from './LeftNav';
import RunsTimeline from './RunsTimeline';
import TelemetryTab from './TelemetryTab';
import GovernanceTab from './GovernanceTab';
import TrustTab from './TrustTab';
import LiveEventStrip from './LiveEventStrip';
import ChatTab from './ChatTab';
import { getMockSnapshot } from '../../services/mockSnapshot';
import { normalizeSnapshot } from '../../services/snapshotAdapter';
import './shell.css';

const POLL_INTERVAL_MS = 10000;
const DEV_MODE = import.meta.env.VITE_DEV_MODE === 'true';

function findRunById(runs, runId) {
  if (!runId) {
    return null;
  }
  return runs.find((run) => run.execution_id === runId) || null;
}

export default function ValhallaShell() {
  const [snapshot, setSnapshot] = useState(null);
  const [snapshotUpdatedAt, setSnapshotUpdatedAt] = useState(null);
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const [snapshotError, setSnapshotError] = useState(null);
  const [stale, setStale] = useState(false);
  const [selectedRunId, setSelectedRunId] = useState(null);
  const [activeRightTab, setActiveRightTab] = useState('telemetry');
  const [riskFilterEnabled, setRiskFilterEnabled] = useState(false);
  const [adapterFilter, setAdapterFilter] = useState(null);
  const [governanceHighlight, setGovernanceHighlight] = useState(null);
  const [projectionProfileOverride, setProjectionProfileOverride] = useState(null);

  const hasLoadedRef = useRef(false);

  const fetchSnapshot = async () => {
    if (DEV_MODE) {
      const payload = normalizeSnapshot(getMockSnapshot());
      setSnapshot(payload);
      setSnapshotUpdatedAt(Date.now());
      setSnapshotError(null);
      setStale(false);

      const runs = Array.isArray(payload?.runs) ? payload.runs : [];
      setSelectedRunId((previous) => {
        if (previous && runs.some((run) => run.execution_id === previous)) {
          return previous;
        }
        if (!previous && hasLoadedRef.current && runs.length === 0) {
          return null;
        }
        return runs[0]?.execution_id || null;
      });
      hasLoadedRef.current = true;
      return;
    }

    setSnapshotLoading(true);
    try {
      const response = await fetch('/api/workspace-snapshot', {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
      });
      if (!response.ok) {
        throw new Error(`snapshot request failed: ${response.status}`);
      }
      const rawPayload = await response.json();
      const payload = normalizeSnapshot(rawPayload);
      setSnapshot(payload);
      setSnapshotUpdatedAt(Date.now());
      setSnapshotError(null);
      setStale(false);

      const runs = Array.isArray(payload?.runs) ? payload.runs : [];
      setSelectedRunId((previous) => {
        if (previous && runs.some((run) => run.execution_id === previous)) {
          return previous;
        }
        if (!previous && hasLoadedRef.current && runs.length === 0) {
          return null;
        }
        return runs[0]?.execution_id || null;
      });
      hasLoadedRef.current = true;
    } catch (error) {
      setSnapshotError(error instanceof Error ? error.message : 'unknown snapshot error');
      setStale(true);
    } finally {
      setSnapshotLoading(false);
    }
  };

  useEffect(() => {
    fetchSnapshot();
    if (DEV_MODE) {
      return;
    }
    const timer = setInterval(fetchSnapshot, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, []);

  const runs = Array.isArray(snapshot?.runs) ? snapshot.runs : [];
  const selectedRun = useMemo(() => findRunById(runs, selectedRunId), [runs, selectedRunId]);

  const filteredRuns = useMemo(() => {
    let output = runs;
    if (riskFilterEnabled) {
      output = output.filter((run) => run.rollback_triggered || run.verification_result === 'failed');
    }
    if (adapterFilter) {
      output = output.filter((run) => run.adapter_id === adapterFilter);
    }
    return output;
  }, [runs, riskFilterEnabled, adapterFilter]);

  const sectionList = snapshot?.navigation?.sections || [];
  const statusBar = snapshot?.status_bar || {
    active_profile: 'prod',
    requires_immediate_tightening: false,
    watchlist_count: 0,
    total_records: 0,
  };

  const onSelectNav = (section) => {
    if (section === 'telemetry' || section === 'governance' || section === 'trust' || section === 'chat') {
      setActiveRightTab(section);
      return;
    }
    if (section === 'runs' || section === 'replay') {
      return;
    }
    setActiveRightTab('governance');
    setGovernanceHighlight(`coming-soon:${section}`);
  };

  const onProfileClick = () => {
    setActiveRightTab('governance');
  };

  const onTighteningClick = () => {
    setRiskFilterEnabled((value) => !value);
  };

  const onEventSelectRun = (executionId) => {
    setSelectedRunId(executionId);
  };

  const renderRightTab = () => {
    if (!snapshot) {
      return (
        <div className="shell-pane-empty">
          <h3>Awaiting Workspace Snapshot</h3>
          <p>Connect backend endpoint GET /api/workspace-snapshot to drive shell state.</p>
        </div>
      );
    }

    if (activeRightTab === 'telemetry') {
      return <TelemetryTab telemetryCenter={snapshot.telemetry_center} selectedRun={selectedRun} />;
    }
    if (activeRightTab === 'governance') {
      return (
        <GovernanceTab
          governanceCenter={snapshot.governance_center}
          highlightedSuggestionId={governanceHighlight}
          profileOverride={projectionProfileOverride}
          onSuggestionSelect={setGovernanceHighlight}
          onProjectionProfileSelect={setProjectionProfileOverride}
        />
      );
    }
    if (activeRightTab === 'trust') {
      return (
        <TrustTab
          trustCenter={snapshot.trust_center}
          onFilterAdapter={(adapterId) => setAdapterFilter(adapterId)}
          onWatchlistAdapter={(adapterId) => {
            setAdapterFilter(adapterId);
            setActiveRightTab('governance');
          }}
        />
      );
    }
    if (activeRightTab === 'chat') {
      return <ChatTab selectedRun={selectedRun} />;
    }

    return (
      <div className="shell-pane-empty">
        <h3>Section Coming Soon</h3>
        <p>{activeRightTab}</p>
      </div>
    );
  };

  return (
    <div className="valhalla-shell">
      <StatusBar
        statusBar={statusBar}
        generatedAt={snapshot?.generated_at || null}
        stale={stale}
        loading={snapshotLoading}
        error={snapshotError}
        onProfileClick={onProfileClick}
        onTighteningClick={onTighteningClick}
      />

      <div className="shell-body">
        <LeftNav
          sections={sectionList}
          activeSection={activeRightTab}
          onSelectSection={onSelectNav}
        />

        <RunsTimeline
          runs={filteredRuns}
          replayIndex={snapshot?.replay_index || []}
          selectedRunId={selectedRunId}
          adapterFilter={adapterFilter}
          riskFilterEnabled={riskFilterEnabled}
          onSelectRun={setSelectedRunId}
          onReplayRequest={(executionId) => {
            // Placeholder until dedicated replay route exists.
            console.log(`${executionId} replay requested`);
          }}
          onClearAdapterFilter={() => setAdapterFilter(null)}
        />

        <div className="shell-right-pane">{renderRightTab()}</div>
      </div>

      <LiveEventStrip
        events={snapshot?.live_event_stream || []}
        onSelectRun={onEventSelectRun}
      />

      {snapshotUpdatedAt && (
        <div className="snapshot-footnote">Snapshot updated {new Date(snapshotUpdatedAt).toLocaleTimeString()}</div>
      )}
    </div>
  );
}
