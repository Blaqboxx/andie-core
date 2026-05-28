import { useEffect, useRef, useState } from "react";

const ATTACH_TYPES = ["Image", "File", "Audio", "Log"];
const THINKING_LABELS = ["PROCESSING", "REASONING", "ROUTING", "EXECUTING"];
const TELEMETRY_MUTE_MS = 120000;

const InteractionMode = Object.freeze({
  CASUAL: "CASUAL",
  DIRECTIVE: "DIRECTIVE",
  OPERATIONAL: "OPERATIONAL",
  DEBUG: "DEBUG",
  EMERGENCY: "EMERGENCY",
  BUILD: "BUILD",
  CONVERSATIONAL: "CONVERSATIONAL",
});

const LIGHTWEIGHT_INPUTS = [
  "hello",
  "hi",
  "hey",
  "yo",
  "sup",
  "thanks",
  "thank you",
  "thx",
  "you there",
  "are you there",
  "ping",
];

const RESPONSE_LIBRARY = {
  directiveReceived: [
    "Directive queued. Orchestrator is on it.",
    "Accepted. Routing execution across active workers.",
    "Directive received. Dispatching now.",
  ],
  directiveComplete: [
    "Done. Execution path held stable and no drift was flagged.",
    "Executed. Target state converged and telemetry is clean.",
    "Completed. Runtime remained steady through the operation.",
  ],
  status: [
    "All nominal. W4 injection is steady at 0.8 and scheduler tick is clean.",
    "Nominal state confirmed. Memory pressure is elevated at 84% but contained.",
    "Operationally stable. Sentinel queue is elevated but controlled.",
  ],
  query: [
    "Qdrant is driving memory load. Current pressure is elevated, not critical.",
    "Trading remains in paper mode. Consensus signals are logged but below live threshold.",
    "Orchestration latency is within target. No regression on current workload class.",
  ],
  override: [
    "Override applied. Routing now prioritizes manual operator directives.",
    "Override committed. Automatic escalation path is suspended until cleared.",
  ],
  pause: [
    "Holding. All queued tasks suspended. Active I/O completes before freeze.",
    "Paused. New dispatch is blocked and running streams are draining cleanly.",
  ],
  resume: [
    "Back online. Resuming from held state. No tasks dropped.",
    "Resumed. Queue release is in motion and continuity is intact.",
  ],
  halt: [
    "Hard stop issued. All agents halted. Manual restart required to resume.",
    "Hard stop confirmed. Execution is terminated until operator restart.",
  ],
  insight: [
    "Noticed: Sentinel queue depth has spiked three times in the last hour. Pattern points to upstream rate limiting.",
    "Flagged: memory pressure is tracking upward faster than baseline. Qdrant growth is the driver.",
    "Observed: orchestration skew increased during last cycle. I am watching for secondary drift.",
  ],
  casualGreeting: ["Hello Jamai. ANDIE online and stable. What would you like to work on?", "Hello. Ready.", "Hey. ANDIE online. Ready when you are."],
  casualAck: ["Acknowledged.", "Copy that.", "Understood."],
  conversational: ["I am here.", "Online and listening.", "Present. What do you need?"],
  emergency: [
    "Emergency posture active. Prioritizing containment and service continuity.",
    "Critical path elevated. I am locking nonessential workflows and tracking blast radius.",
  ],
  build: [
    "Build path selected. I can run compile, test, and deploy in sequence.",
    "Build context loaded. Say go and I will execute the pipeline plan.",
  ],
  debug: [
    "Debug mode engaged. Share the failure point and I will trace it to root cause.",
    "Send the error surface. I will isolate the failing path and propose a fix.",
  ],
};

const PROACTIVE_MESSAGES = [
  "Qdrant index is growing. At current rate, memory ceiling hits in ~4 hours. I can trigger a compaction - confirm or I'll auto-run at 90%.",
  "Sentinel has been quiet for 11 minutes. Last heartbeat was clean. Noting the gap.",
  "CognitionProvider routed 3 tasks to Claude in the last 10 minutes - all complex reasoning class. Ollama load is low. Expected.",
  "W4 scheduler tick completed. No worker failures. Injection rate holding at 0.8.",
  "Trading ConsensusEngine is running in paper mode. Two signals logged this session - neither met the 0.65 confidence threshold. Holding.",
];

function nowTime() {
  return new Date().toLocaleTimeString([], { hour12: false });
}

function formatUptime(totalSeconds) {
  const h = String(Math.floor(totalSeconds / 3600)).padStart(2, "0");
  const m = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
  const s = String(totalSeconds % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function fileType(name) {
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (ext === "pdf") return "pdf";
  if (ext === "csv") return "csv";
  return "other";
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function normalizeInput(input) {
  return input
    .toLowerCase()
    .replace(/[!?.,]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function classifyInteractionMode(input) {
  const text = normalizeInput(input);

  if (!text) return InteractionMode.CONVERSATIONAL;
  if (LIGHTWEIGHT_INPUTS.includes(text)) return InteractionMode.CASUAL;
  if (/(urgent|emergency|sev1|critical|incident|outage|down)/.test(text)) return InteractionMode.EMERGENCY;
  if (/(build|compile|pipeline|release|artifact|docker build)/.test(text)) return InteractionMode.BUILD;
  if (/(debug|trace|stack|exception|error|bug|failing test)/.test(text)) return InteractionMode.DEBUG;
  if (/(status|health|check|how|state|report|log|telemetry|any issues|issues)/.test(text)) return InteractionMode.OPERATIONAL;
  if (/(deploy|run|execute|launch|start|override|force|bypass|pause|resume|halt|stop all)/.test(text)) return InteractionMode.DIRECTIVE;

  return InteractionMode.CONVERSATIONAL;
}

function mkReply(input, interactionMode) {
  const text = normalizeInput(input);
  const hasInsightCue = /(anomaly|warn|flag|spike)/.test(text);
  const asksStatus = /(check|status|health|how|state)/.test(text);
  const isExecution = /(deploy|run|execute|launch|start)/.test(text);
  const asksDigest = /(digest|report|log)/.test(text);
  const isOverride = /(override|force|bypass)/.test(text);
  const isPause = /(pause|hold|suspend|freeze)/.test(text);
  const isResume = /(resume|unpause|continue|back online)/.test(text);
  const isHalt = /(halt|hard stop|stop all)/.test(text);

  if (interactionMode === InteractionMode.CASUAL) {
    if (/^(thanks|thank you|thx)$/.test(text)) {
      return { mode: "SYSTEM", text: pick(RESPONSE_LIBRARY.casualAck) };
    }
    return { mode: "SYSTEM", text: pick(RESPONSE_LIBRARY.casualGreeting) };
  }

  if (interactionMode === InteractionMode.CONVERSATIONAL) {
    return { mode: "SYSTEM", text: pick(RESPONSE_LIBRARY.conversational) };
  }

  if (interactionMode === InteractionMode.EMERGENCY) {
    return { mode: "WARN", text: pick(RESPONSE_LIBRARY.emergency) };
  }

  if (interactionMode === InteractionMode.BUILD) {
    return { mode: "REPORT", text: pick(RESPONSE_LIBRARY.build) };
  }

  if (interactionMode === InteractionMode.DEBUG) {
    return { mode: "REPORT", text: pick(RESPONSE_LIBRARY.debug) };
  }

  if (hasInsightCue) {
    return {
      mode: "INSIGHT",
      text: pick(RESPONSE_LIBRARY.insight),
    };
  }

  if (isHalt) {
    return { mode: "SYSTEM", text: pick(RESPONSE_LIBRARY.halt) };
  }

  if (isResume) {
    return { mode: "SYSTEM", text: pick(RESPONSE_LIBRARY.resume) };
  }

  if (isPause) {
    return { mode: "SYSTEM", text: pick(RESPONSE_LIBRARY.pause) };
  }

  if (isOverride) {
    return {
      mode: "SYSTEM",
      text: pick(RESPONSE_LIBRARY.override),
    };
  }

  if (interactionMode === InteractionMode.OPERATIONAL || asksStatus) {
    if (asksDigest) {
      return {
        mode: "REPORT",
        text: "Digest assembled. One item needs your attention: stale contract in Trading requires manual override.",
        log: {
          title: "Digest build",
          lines: [
            { ts: nowTime(), level: "OK", msg: "RBR W4 reconciliation complete." },
            { ts: nowTime(), level: "WARN", msg: "Sentinel queue depth elevated above threshold." },
            { ts: nowTime(), level: "ERR", msg: "One stale contract requires manual override." },
          ],
        },
        files: [
          { name: "daily-digest.pdf", size: "1.4 MB" },
          { name: "rebalance-plan.csv", size: "326 KB" },
        ],
      };
    }

    return {
      mode: "REPORT",
      text: asksStatus ? pick(RESPONSE_LIBRARY.status) : pick(RESPONSE_LIBRARY.query),
    };
  }

  if (isExecution) {
    return {
      received: {
        mode: "SYSTEM",
        text: pick(RESPONSE_LIBRARY.directiveReceived),
      },
      mode: "REPORT",
      text: pick(RESPONSE_LIBRARY.directiveComplete),
    };
  }

  if (asksDigest) {
    return {
      mode: "REPORT",
      text: "Digest assembled. One item needs your attention: stale contract in Trading requires manual override.",
      log: {
        title: "Digest build",
        lines: [
          { ts: nowTime(), level: "OK", msg: "RBR W4 reconciliation complete." },
          { ts: nowTime(), level: "WARN", msg: "Sentinel queue depth elevated above threshold." },
          { ts: nowTime(), level: "ERR", msg: "One stale contract requires manual override." },
        ],
      },
      files: [
        { name: "daily-digest.pdf", size: "1.4 MB" },
        { name: "rebalance-plan.csv", size: "326 KB" },
      ],
    };
  }

  return {
    mode: "REPORT",
    text: pick(RESPONSE_LIBRARY.query),
  };
}

export default function ChatSurface() {
  const [status, setStatus] = useState("online");
  const [uptime, setUptime] = useState(3 * 3600 + 22 * 60 + 14);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [voice, setVoice] = useState(false);
  const [showAttach, setShowAttach] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [thinkingLabelIndex, setThinkingLabelIndex] = useState(0);
  const proactiveBagRef = useRef([]);
  const telemetryMuteUntilRef = useRef(0);
  const [messages, setMessages] = useState([
    {
      id: "m-1",
      role: "andie",
      mode: "SYSTEM",
      ts: nowTime(),
      text: "All systems nominal. 7 of 11 agents active. Memory pressure noted at 84% - Qdrant index is large, not critical. W4 RBR cleared at 0.82. Phase C.2 staged. Ready for directives.",
    },
  ]);

  useEffect(() => {
    const id = window.setInterval(() => setUptime((v) => v + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const bootInsightTimer = window.setTimeout(() => {
      if (Date.now() < telemetryMuteUntilRef.current) {
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `boot-insight-${Date.now()}`,
          role: "andie",
          mode: "INSIGHT",
          ts: nowTime(),
          text: "One item flagged during startup: a stale contract in Trading requires manual override before the next reconciliation window. I've held the queue. Confirm when handled.",
        },
      ]);
    }, 8000);

    return () => window.clearTimeout(bootInsightTimer);
  }, []);

  useEffect(() => {
    if (!typing) {
      setThinkingLabelIndex(0);
      return;
    }

    const id = window.setInterval(() => {
      setThinkingLabelIndex((v) => (v + 1) % THINKING_LABELS.length);
    }, 800);

    return () => window.clearInterval(id);
  }, [typing]);

  useEffect(() => {
    if (!proactiveBagRef.current.length) {
      proactiveBagRef.current = [...PROACTIVE_MESSAGES]
        .map((text) => ({ text, sort: Math.random() }))
        .sort((a, b) => a.sort - b.sort)
        .map((entry) => entry.text);
    }

    let timerId = null;
    let cancelled = false;

    const schedule = () => {
      const nextDelay = 45000 + Math.floor(Math.random() * 45001);
      timerId = window.setTimeout(() => {
        if (cancelled) return;

        if (Math.random() < 0.3 && Date.now() >= telemetryMuteUntilRef.current) {
          if (!proactiveBagRef.current.length) {
            proactiveBagRef.current = [...PROACTIVE_MESSAGES]
              .map((text) => ({ text, sort: Math.random() }))
              .sort((a, b) => a.sort - b.sort)
              .map((entry) => entry.text);
          }

          const proactiveText = proactiveBagRef.current.pop();
          setMessages((prev) => [
            ...prev,
            {
              id: `insight-${Date.now()}`,
              role: "andie",
              mode: "INSIGHT",
              ts: nowTime(),
              text: proactiveText,
            },
          ]);
        }

        schedule();
      }, nextDelay);
    };

    schedule();

    return () => {
      cancelled = true;
      if (timerId) window.clearTimeout(timerId);
    };
  }, []);

  const statusText = status === "halted" ? "BACKEND: HALTED" : status === "paused" ? "BACKEND: PAUSED" : "BACKEND: ONLINE";

  const statusStyles =
    status === "halted"
      ? { color: "#ff9f9f", borderColor: "rgba(196, 48, 48, 0.6)" }
      : status === "paused"
        ? { color: "#d6ac62", borderColor: "rgba(196, 122, 26, 0.45)" }
        : { color: "#4ddf80", borderColor: "#1a5c2a" };

  const placeholder = "Message ANDIE...";

  function togglePause() {
    setStatus((prev) => {
      if (prev === "halted") return "halted";
      return prev === "paused" ? "online" : "paused";
    });
  }

  function haltNow() {
    setStatus("halted");
    setMessages((prev) => [
      ...prev,
      {
        id: `halt-${Date.now()}`,
        role: "andie",
        mode: "SYSTEM",
        ts: nowTime(),
        text: pick(RESPONSE_LIBRARY.halt),
      },
    ]);
  }

  function addAttachment(kind) {
    setAttachments((prev) => [...prev, `${kind} ${prev.length + 1}`]);
  }

  function removeAttachment(label) {
    setAttachments((prev) => prev.filter((v) => v !== label));
  }

  function send() {
    const value = input.trim();
    if (!value || typing) return;

    const interactionMode = classifyInteractionMode(value);
    if (interactionMode === InteractionMode.CASUAL || interactionMode === InteractionMode.CONVERSATIONAL) {
      telemetryMuteUntilRef.current = Date.now() + TELEMETRY_MUTE_MS;
    }

    const userMessage = {
      id: `u-${Date.now()}`,
      role: "operator",
      ts: nowTime(),
      text: value,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setShowAttach(false);
    setTyping(true);

    const reply = mkReply(value, interactionMode);

    if (reply.received) {
      window.setTimeout(() => {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-received-${Date.now()}`,
            role: "andie",
            mode: reply.received.mode,
            ts: nowTime(),
            text: reply.received.text,
          },
        ]);
      }, 700);
    }

    window.setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "andie",
          mode: reply.mode,
          ts: nowTime(),
          text: reply.text,
          log: reply.log,
          files: reply.files,
        },
      ]);
      setTyping(false);
      setAttachments([]);
    }, 3000);
  }

  function onInputKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  function renderFileRow(file) {
    const t = fileType(file.name);
    const badgeStyle =
      t === "pdf"
        ? { background: "#c43030", color: "#fff" }
        : t === "csv"
          ? { background: "#4ddf80", color: "#041108" }
          : { background: "#244131", color: "#d4f0dc" };

    return (
      <div key={file.name} style={styles.fileRow}>
        <div style={styles.fileLeft}>
          <span style={{ ...styles.fileBadge, ...badgeStyle }}>{t.toUpperCase()}</span>
          <div>
            <div style={styles.fileName}>{file.name}</div>
            <div style={styles.fileSize}>{file.size}</div>
          </div>
        </div>
        <button type="button" style={styles.textLink}>
          Download
        </button>
      </div>
    );
  }

  return (
    <section style={styles.root}>
      <style>{cssAnimations}</style>

      <div style={styles.statusRow}>
        <div style={{ ...styles.statusPill, color: statusStyles.color, borderColor: statusStyles.borderColor }}>
          <span style={{ ...styles.dot, ...(status === "online" ? styles.dotPulse : null), background: statusStyles.color }} />
          {statusText}
        </div>
        <div style={styles.controlsRow}>
          <button type="button" style={styles.pauseBtn} onClick={togglePause}>
            {status === "paused" ? "Resume" : "Pause"}
          </button>
          <button type="button" style={styles.haltBtn} onClick={haltNow}>
            Halt
          </button>
        </div>
      </div>

      <header style={styles.surfaceRow}>
        <div>
          <div style={styles.overline}>CURRENT SURFACE</div>
          <h1 style={styles.title}>Chat</h1>
          <p style={styles.subtitle}>Command interface for orchestrator tasks, workflows, and voice-driven actions.</p>
        </div>
        <div style={styles.controlsCol}>
          <div style={styles.backendDim}>{statusText}</div>
          <div style={styles.controlsRow}>
            <button type="button" style={styles.pauseBtn} onClick={togglePause}>
              {status === "paused" ? "Resume" : "Pause"}
            </button>
            <button type="button" style={styles.haltBtn} onClick={haltNow}>
              Halt
            </button>
          </div>
        </div>
      </header>

      <div style={styles.statsRow}>
        <div style={styles.statCol}>
          <div style={styles.statLabel}>AGENTS ACTIVE</div>
          <div style={styles.statValue}>5</div>
        </div>
        <div style={styles.statCol}>
          <div style={styles.statLabel}>RBR W4</div>
          <div style={styles.statValue}>Stable</div>
        </div>
        <div style={styles.statCol}>
          <div style={styles.statLabel}>MEMORY %</div>
          <div style={styles.statValue}>84%</div>
        </div>
        <div style={styles.statCol}>
          <div style={styles.statLabel}>UPTIME</div>
          <div style={styles.statValue}>{formatUptime(uptime)}</div>
        </div>
      </div>

      <div style={styles.andieHeaderRow}>
        <div>
          <div style={styles.andieLabel}>ANDIE</div>
          <div style={styles.andieSub}>Command interface online</div>
        </div>
        <button type="button" style={styles.textLink}>
          Commands
        </button>
      </div>

      <div style={styles.feed}>
        {messages.map((m) => {
          if (m.role === "operator") {
            return (
              <div key={m.id} style={styles.operatorRow}>
                <div style={styles.directiveTiny}>DIRECTIVE</div>
                <div style={styles.operatorText}>{m.text}</div>
              </div>
            );
          }

          return (
            <div key={m.id} style={styles.andieRow}>
              <div style={styles.metaRow}>
                <span style={styles.andieLabel}>ANDIE</span>
                <span style={styles.modeLabel}>{m.mode}</span>
                <span style={styles.timeLabel}>{m.ts}</span>
              </div>
              <div style={styles.andieText}>{m.text}</div>

              {m.log ? (
                <div style={styles.logStrip}>
                  <div style={styles.logTitle}>▣ {m.log.title}</div>
                  {m.log.lines.map((line, idx) => (
                    <div key={`${m.id}-l-${idx}`} style={styles.logLine}>
                      <span style={styles.logTs}>[{line.ts}]</span>
                      <span
                        style={{
                          ...styles.logLevel,
                          color: line.level === "OK" ? "#4ddf80" : line.level === "WARN" ? "#d6ac62" : "#ff9f9f",
                        }}
                      >
                        {line.level}
                      </span>
                      <span>{line.msg}</span>
                    </div>
                  ))}
                </div>
              ) : null}

              {Array.isArray(m.files) && m.files.length ? <div style={styles.filesWrap}>{m.files.map(renderFileRow)}</div> : null}
            </div>
          );
        })}

        {typing ? (
          <div style={styles.andieRow}>
            <div style={styles.metaRow}>
              <span style={styles.andieLabel}>ANDIE</span>
              <span style={styles.modeLabel}>{THINKING_LABELS[thinkingLabelIndex]}</span>
              <span style={styles.timeLabel}>{nowTime()}</span>
            </div>
            <div style={styles.typingInline}>
              <span className="vh-dot" />
              <span className="vh-dot" />
              <span className="vh-dot" />
            </div>
          </div>
        ) : null}
      </div>

      <div style={styles.bottomArea}>
        {showAttach ? (
          <div style={styles.attachMenu}>
            {ATTACH_TYPES.map((t) => (
              <button key={t} type="button" style={styles.attachItem} onClick={() => addAttachment(t)}>
                {t}
              </button>
            ))}
          </div>
        ) : null}

        {attachments.length > 0 ? (
          <div style={styles.attachmentsRow}>
            {attachments.map((a) => (
              <span key={a} style={styles.attachmentChip}>
                {a}
                <button type="button" style={styles.removeX} onClick={() => removeAttachment(a)}>
                  x
                </button>
              </span>
            ))}
          </div>
        ) : null}

        <div style={styles.inputRow}>
          <button type="button" style={styles.iconBtn} onClick={() => setShowAttach((v) => !v)}>
            +
          </button>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder={placeholder}
            style={styles.input}
          />
          <button
            type="button"
            style={{ ...styles.iconBtn, ...(voice ? styles.iconBtnActive : null) }}
            onClick={() => setVoice((v) => !v)}
            aria-pressed={voice}
          >
            mic
          </button>
        </div>
      </div>
    </section>
  );
}

const styles = {
  root: {
    minHeight: "100%",
    height: "100%",
    display: "flex",
    flexDirection: "column",
    background: "#0b140f",
    color: "#d4f0dc",
    fontFamily: "var(--font-sans)",
    boxSizing: "border-box",
    overflow: "hidden",
  },
  statusRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "12px 24px",
    borderBottom: "1px solid rgba(31, 58, 41, 0.5)",
  },
  statusPill: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    fontSize: 11,
    letterSpacing: ".1em",
    textTransform: "uppercase",
    border: "1px solid #1a5c2a",
    borderRadius: 999,
    padding: "6px 10px",
    lineHeight: 1,
    background: "transparent",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  dotPulse: {
    animation: "vhPulse 1.4s ease-in-out infinite",
  },
  controlsRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
  },
  pauseBtn: {
    border: "1px solid #244131",
    borderRadius: 6,
    background: "transparent",
    color: "#b7d8c0",
    fontSize: 12,
    padding: "6px 12px",
    cursor: "pointer",
  },
  haltBtn: {
    border: "none",
    borderRadius: 6,
    background: "#c43030",
    color: "#ffffff",
    fontSize: 12,
    padding: "6px 12px",
    cursor: "pointer",
  },
  surfaceRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 16,
    padding: "0 24px 16px",
  },
  overline: {
    marginTop: 10,
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: ".1em",
    color: "#3d6b4a",
    marginBottom: 6,
  },
  title: {
    margin: 0,
    fontSize: 28,
    fontWeight: 400,
    lineHeight: 1.1,
    color: "#d4f0dc",
  },
  subtitle: {
    margin: "8px 0 0 0",
    fontSize: 13,
    lineHeight: 1.6,
    color: "#7ab88a",
  },
  controlsCol: {
    marginTop: 12,
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: 6,
  },
  backendDim: {
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: ".08em",
    color: "#5d8a68",
  },
  statsRow: {
    padding: "0 24px",
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: 30,
  },
  statCol: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },
  statLabel: {
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: ".1em",
    color: "#3d6b4a",
  },
  statValue: {
    fontSize: 19,
    fontWeight: 400,
    lineHeight: 1.1,
    color: "#d4f0dc",
  },
  andieHeaderRow: {
    marginTop: 18,
    padding: "0 24px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  andieLabel: {
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: ".08em",
    color: "#4ddf80",
    lineHeight: 1,
  },
  andieSub: {
    marginTop: 5,
    fontSize: 13,
    lineHeight: 1.5,
    color: "#7ab88a",
  },
  textLink: {
    border: "none",
    background: "transparent",
    color: "#8ebf99",
    cursor: "pointer",
    fontSize: 12,
    padding: 0,
  },
  sectionLabel: {
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: ".1em",
    color: "#3d6b4a",
  },
  feed: {
    marginTop: 14,
    padding: "0 24px",
    flex: 1,
    minHeight: 0,
    overflowY: "auto",
    display: "flex",
    flexDirection: "column",
    gap: 14,
    paddingBottom: 10,
  },
  andieRow: {
    width: "100%",
  },
  metaRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  modeLabel: {
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: ".08em",
    color: "#5d8a68",
    lineHeight: 1,
  },
  timeLabel: {
    fontSize: 10,
    color: "#5d8a68",
    lineHeight: 1,
  },
  andieText: {
    fontSize: 13,
    lineHeight: 1.6,
    color: "#d4f0dc",
    whiteSpace: "pre-wrap",
  },
  logStrip: {
    marginTop: 8,
    width: "100%",
    background: "#0a0f0c",
    borderRadius: 4,
    padding: "7px 8px",
    boxSizing: "border-box",
    fontFamily: "var(--font-mono)",
    fontSize: 11,
    lineHeight: 1.5,
  },
  logTitle: {
    color: "#8ebf99",
    marginBottom: 5,
    fontFamily: "var(--font-sans)",
    fontSize: 11,
    letterSpacing: ".03em",
  },
  logLine: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    color: "#d4f0dc",
  },
  logTs: {
    color: "#5d8a68",
  },
  logLevel: {
    fontWeight: 700,
    minWidth: 32,
  },
  filesWrap: {
    marginTop: 8,
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  fileRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "7px 0",
    borderBottom: "1px solid rgba(30, 56, 37, 0.6)",
  },
  fileLeft: {
    display: "flex",
    alignItems: "center",
    gap: 9,
    minWidth: 0,
  },
  fileBadge: {
    display: "inline-block",
    borderRadius: 4,
    padding: "2px 6px",
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: ".06em",
    minWidth: 34,
    textAlign: "center",
  },
  fileName: {
    fontSize: 13,
    fontWeight: 600,
    color: "#d4f0dc",
  },
  fileSize: {
    marginTop: 2,
    fontSize: 11,
    color: "#5d8a68",
  },
  operatorRow: {
    width: "100%",
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
  },
  directiveTiny: {
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: ".08em",
    color: "#d6ac62",
    marginBottom: 3,
  },
  operatorText: {
    fontSize: 13,
    lineHeight: 1.6,
    textAlign: "right",
    color: "#d4f0dc",
    maxWidth: "78%",
    whiteSpace: "pre-wrap",
  },
  typingInline: {
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
    paddingTop: 2,
  },
  bottomArea: {
    marginTop: 4,
    padding: "8px 24px 14px",
  },
  attachMenu: {
    marginTop: 8,
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
  },
  attachItem: {
    border: "1px solid #244131",
    borderRadius: 999,
    background: "#121d17",
    color: "#8ebf99",
    fontSize: 12,
    padding: "4px 9px",
    cursor: "pointer",
  },
  attachmentsRow: {
    marginTop: 8,
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
  },
  attachmentChip: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    border: "1px solid #244131",
    borderRadius: 999,
    padding: "2px 8px",
    fontSize: 11,
    color: "#d4f0dc",
    background: "rgba(20, 32, 24, 0.6)",
  },
  removeX: {
    border: "none",
    background: "transparent",
    color: "#8ebf99",
    fontSize: 14,
    cursor: "pointer",
    padding: 0,
    lineHeight: 1,
  },
  inputRow: {
    marginTop: 10,
    display: "grid",
    gridTemplateColumns: "34px 1fr 46px",
    gap: 8,
    alignItems: "center",
  },
  iconBtn: {
    border: "1px solid #2a4636",
    borderRadius: 6,
    background: "#121d17",
    color: "#9ec7a7",
    fontSize: 13,
    height: 34,
    cursor: "pointer",
    textTransform: "none",
  },
  iconBtnActive: {
    borderColor: "#4ddf80",
    background: "rgba(77, 223, 128, 0.18)",
    color: "#4ddf80",
  },
  input: {
    border: "1px solid #2a4636",
    borderRadius: 6,
    background: "#121d17",
    color: "#d4f0dc",
    padding: "0 10px",
    height: 34,
    fontSize: 13,
    fontFamily: "var(--font-sans)",
    outline: "none",
  },
};

const cssAnimations = `
@keyframes vhPulse {
  0% { transform: scale(0.9); opacity: 0.6; }
  50% { transform: scale(1.12); opacity: 1; }
  100% { transform: scale(0.9); opacity: 0.6; }
}

.vh-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #4ddf80;
  animation: vhTyping 1s ease-in-out infinite;
}
.vh-dot:nth-child(2) { animation-delay: 0.15s; }
.vh-dot:nth-child(3) { animation-delay: 0.3s; }

@keyframes vhTyping {
  0%, 80%, 100% { transform: translateY(0); opacity: 0.35; }
  40% { transform: translateY(-3px); opacity: 1; }
}
`;
