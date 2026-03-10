// ─── MCP Protocol Request (universal tool transport) ─────────────
export function sendMCPRequest(type, payload) {
  return new Promise((resolve, reject) => {
    const id = `mcp_${Date.now()}_${Math.floor(Math.random()*10000)}`;
    if (!socket?.connected) {
      return reject(new Error('Socket not connected'));
    }
    // Listen for one-time response
    const responseEvent = `mcp:response:${id}`;
    const timeout = setTimeout(() => {
      socket.off(responseEvent, onResponse);
      reject(new Error('MCP request timeout'));
    }, 10000);
    function onResponse(data) {
      clearTimeout(timeout);
      socket.off(responseEvent, onResponse);
      if (data.success) {
        resolve(data.result);
      } else {
        reject(new Error(data.error || 'Unknown MCP error'));
      }
    }
    socket.on(responseEvent, onResponse);
    socket.emit('mcp:request', { id, type, payload });
  });
}
import { io } from 'socket.io-client';
import { emit, Events, setSocketBridge } from '../../../orchestrator/eventBus';
import useAndieStore from '../store/useAndieStore';

const BACKEND_URL = 'http://localhost:3001';

let socket = null;

// ─── Retry-Safe Message Queue ─────────────────────────────
// Queues messages while disconnected; deduplicates by ID.
const pendingQueue = [];    // { id, event, data, attempts }
const sentIds = new Set();  // dedup: IDs already confirmed
const MAX_QUEUE = 50;
const MAX_RETRIES = 3;

function enqueue(event, data) {
  const id = data.id || `msg_${Date.now()}`;
  if (sentIds.has(id)) return id; // dedup
  if (pendingQueue.length >= MAX_QUEUE) pendingQueue.shift();
  pendingQueue.push({ id, event, data, attempts: 0 });
  flushQueue();
  return id;
}

function flushQueue() {
  if (!socket?.connected || pendingQueue.length === 0) return;
  while (pendingQueue.length > 0) {
    const msg = pendingQueue[0];
    if (msg.attempts >= MAX_RETRIES) {
      console.warn(`[Socket] Dropping message after ${MAX_RETRIES} retries:`, msg.id);
      pendingQueue.shift();
      continue;
    }
    msg.attempts++;
    socket.emit(msg.event, msg.data);
    sentIds.add(msg.id);
    pendingQueue.shift();
  }
  // Cap sentIds memory
  if (sentIds.size > 500) {
    const arr = [...sentIds];
    arr.splice(0, arr.length - 200);
    sentIds.clear();
    arr.forEach((id) => sentIds.add(id));
  }
}

// ─── Connect ──────────────────────────────────────────────
export function connectSocket() {
  if (socket?.connected) return;

  const store = useAndieStore.getState();

  socket = io(BACKEND_URL, {
    reconnection: true,
    reconnectionDelay: 2000,
    reconnectionAttempts: Infinity,
    timeout: 5000,
  });

  socket.on('connect', () => {
    console.log('[Socket] Connected:', socket.id);
    store.patch({ socketStatus: 'connected', socketId: socket.id });
    store.addEvent({ type: 'info', message: 'Socket.IO connected', time: 'now' });

    // Flush any queued messages on reconnect
    flushQueue();

    // Bridge eventBus → backend
    setSocketBridge((type, message) => {
      if (socket?.connected) {
        socket.emit('event:emit', { type, message });
      }
    });
  });

  socket.on('disconnect', (reason) => {
    console.log('[Socket] Disconnected:', reason);
    useAndieStore.getState().patch({ socketStatus: 'disconnected', socketId: null });
    useAndieStore.getState().addEvent({ type: 'warning', message: `Socket disconnected: ${reason}`, time: 'now' });
    setSocketBridge(null);
  });

  socket.on('connect_error', (err) => {
    console.warn('[Socket] Connection error:', err.message);
    useAndieStore.getState().patch({ socketStatus: 'error' });
  });

  socket.on('reconnect_attempt', (attempt) => {
    useAndieStore.getState().patch({ socketStatus: 'reconnecting' });
  });

  // ─── Incoming: system info ────────────────────────────
  socket.on('system:info', (data) => {
    console.log('[Socket] Server info:', data);
    useAndieStore.getState().patch({ serverInfo: data });
  });

  // ─── Incoming: module status updates ──────────────────
  socket.on('module:status', (data) => {
    const store = useAndieStore.getState();
    const name = data.name?.toLowerCase();
    if (['andie', 'val', 'sentinel'].includes(name)) {
      store.setConnection(name, { connected: data.connected, status: data.status });
    }
    store.addEvent({ type: 'info', message: `Module ${data.name}: ${data.status}`, time: 'now' });
  });

  // ─── Incoming: module heartbeats ──────────────────────
  socket.on('module:heartbeat', (data) => {
    const store = useAndieStore.getState();
    const name = data.name?.toLowerCase();
    if (['andie', 'val', 'sentinel'].includes(name)) {
      store.setConnection(name, { lastHeartbeat: data.timestamp });
    }
  });

  // ─── Incoming: command responses ──────────────────────
  socket.on('command:response', (data) => {
    const store = useAndieStore.getState();
    store.addDialogue({ from: data.from?.toLowerCase() || 'system', text: data.text });
    emit(Events.SYSTEM_RESPONSE, { from: data.from, text: data.text });
  });

  // ─── Incoming: broadcast events ───────────────────────
  socket.on('event:broadcast', (data) => {
    useAndieStore.getState().addEvent({ type: data.type || 'info', message: data.message, time: 'now' });
  });

  // ─── Incoming: command acknowledgment ─────────────────
  socket.on('command:ack', (data) => {
    if (useAndieStore.getState().settings.debugMode) {
      console.log('[Socket] Command acknowledged:', data);
    }
  });
}

// ─── Disconnect ───────────────────────────────────────────
export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
    useAndieStore.getState().patch({ socketStatus: 'disconnected', socketId: null });
  }
}

// ─── Send command through socket (retry-safe) ────────────
export function sendCommand(target, text, metadata = {}) {
  const id = `cmd_${Date.now()}`;
  const data = { id, target, text, ...metadata };

  if (socket?.connected) {
    socket.emit('command:send', data);
    sentIds.add(id);
    return id;
  }

  // Queue for delivery when reconnected
  console.log('[Socket] Not connected — queuing command:', id);
  enqueue('command:send', data);
  return id;
}

// ─── Send raw event through socket (retry-safe) ──────────
export function sendEvent(type, message) {
  const data = { id: `evt_${Date.now()}`, type, message };

  if (socket?.connected) {
    socket.emit('event:emit', data);
    return;
  }

  enqueue('event:emit', data);
}

// ─── Getters ──────────────────────────────────────────────
export function getSocket() {
  return socket;
}

export function isConnected() {
  return socket?.connected ?? false;
}
