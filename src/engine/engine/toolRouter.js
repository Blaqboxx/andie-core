// ═══════════════════════════════════════════════════════════
// Tool Router — External Tool Registry + Task Execution
//
// Manages registered tools and routes commands that match
// tool patterns through a structured execution pipeline
// with timeout and result formatting.
// ═══════════════════════════════════════════════════════════

const TOOL_TIMEOUT_MS = 10_000;

// ─── Tool Registry ──────────────────────────────────────
const tools = new Map();

export function registerTool(id, schema) {
  tools.set(id, {
    id,
    name: schema.name || id,
    description: schema.description || '',
    pattern: schema.pattern,
    handler: schema.handler,
    category: schema.category || 'general',
    requiresApproval: schema.requiresApproval || false,
    registeredAt: Date.now(),
  });
  console.log(`[ToolRouter] Registered: ${id}`);
}

export function unregisterTool(id) {
  return tools.delete(id);
}

export function getTool(id) {
  return tools.get(id) || null;
}

export function getAllTools() {
  return [...tools.values()];
}

// ─── Route ──────────────────────────────────────────────
// Checks if input text matches any registered tool pattern.

export function routeToTool(text) {
  const lower = text.toLowerCase().trim();
  for (const [id, tool] of tools) {
    if (tool.pattern && tool.pattern.test(lower)) {
      return { matched: true, toolId: id, tool };
    }
  }
  return { matched: false, toolId: null, tool: null };
}

// ─── Execute ────────────────────────────────────────────
// Runs a tool by ID with timeout protection.

export async function executeTool(toolId, params = {}) {
  const tool = tools.get(toolId);
  if (!tool) {
    return { success: false, toolId, error: 'tool_not_found', message: `No tool registered: ${toolId}` };
  }

  const start = performance.now();

  try {
    const result = await Promise.race([
      Promise.resolve(tool.handler(params)),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Tool execution timed out')), TOOL_TIMEOUT_MS),
      ),
    ]);

    const latency = Math.round(performance.now() - start);
    console.log(`[ToolRouter] Executed: ${toolId} (${latency}ms)`);

    return {
      success: true,
      toolId,
      toolName: tool.name,
      category: tool.category,
      result,
      latency,
    };
  } catch (err) {
    const latency = Math.round(performance.now() - start);
    return {
      success: false,
      toolId,
      error: 'execution_error',
      message: err.message,
      latency,
    };
  }
}

// ─── Register Built-in Tools ────────────────────────────

export function registerBuiltinTools() {
  registerTool('calculate', {
    name: 'Calculator',
    description: 'Perform basic arithmetic calculations',
    category: 'utility',
    pattern: /\b(calculate|compute|what is|how much is)\b.*\d/,
    handler: (params) => {
      const expr = params.text?.replace(/[^0-9+\-*/().%\s]/g, '').trim();
      if (!expr) return { answer: null, error: 'No expression found' };
      // Safe validation: only allow numbers and operators
      if (!/^[\d+\-*/().\s%]+$/.test(expr)) {
        return { answer: null, error: 'Invalid expression' };
      }
      try {
        const answer = new Function('"use strict"; return (' + expr + ')')();
        return { answer, expression: expr };
      } catch {
        return { answer: null, error: 'Could not evaluate expression' };
      }
    },
  });

  registerTool('timer', {
    name: 'Timer',
    description: 'Set a countdown timer',
    category: 'utility',
    pattern: /\b(set|start)\b.*\b(timer|countdown|alarm)\b/,
    handler: (params) => {
      const match = params.text?.match(/(\d+)\s*(second|minute|min|sec|hour|hr)/i);
      if (!match) return { set: false, error: 'Could not parse duration' };
      const amount = parseInt(match[1], 10);
      const unit = match[2].toLowerCase();
      let ms = amount * 1000;
      if (/min/.test(unit)) ms = amount * 60_000;
      if (/hour|hr/.test(unit)) ms = amount * 3_600_000;
      return { set: true, duration: ms, display: `${amount} ${unit}(s)` };
    },
  });

  registerTool('timestamp', {
    name: 'Timestamp',
    description: 'Get current date/time information',
    category: 'utility',
    pattern: /\b(what time|what date|current time|today|timestamp|clock)\b/,
    handler: () => {
      const now = new Date();
      return {
        iso: now.toISOString(),
        local: now.toLocaleString(),
        date: now.toLocaleDateString(),
        time: now.toLocaleTimeString(),
        unix: Date.now(),
      };
    },
  });

  registerTool('note', {
    name: 'Quick Note',
    description: 'Save a quick note to short-term memory',
    category: 'memory',
    pattern: /\b(note|jot down|write down)\b/,
    handler: (params) => {
      const text = params.text || '';
      const content = text.replace(/^.*?\b(note|jot down|write down)\b\s*/i, '').trim();
      if (!content) return { saved: false, error: 'No content to save' };
      return { saved: true, content, timestamp: Date.now() };
    },
  });

  console.log(`[ToolRouter] ${tools.size} built-in tools registered`);
}
