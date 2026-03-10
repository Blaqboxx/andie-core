import { register } from '../orchestrator/commandRouter';
import { on, Events } from '../orchestrator/eventBus';
import useAndieStore from '../store/useAndieStore';
import { connectSocket } from './socketService';

import { registerBuiltinTools } from '../engine/toolRouter';

export function initCommands() {
  const { setConnection, addEvent, addTask, tasks } = useAndieStore.getState();

  // Register built-in tools for toolRouter
  registerBuiltinTools();

  // Simulate module connections (will be replaced when real modules register via socket)
  setConnection('andie', { connected: true, status: 'Online' });
  setConnection('val', { connected: true, status: 'Online' });
  setConnection('sentinel', { connected: true, status: 'Active' });

  // Connect Socket.IO transport
  connectSocket();

  // Seed system tasks (only if store is empty — prevents duplicates on HMR)
  if (tasks.length === 0) {
    addTask({ id: 'task-1', title: 'Security scan — perimeter', status: 'active', priority: 'high', owner: 'Sentinel', progress: 72, time: '2m ago' });
    addTask({ id: 'task-2', title: 'Data sync — memory bank', status: 'active', priority: 'normal', owner: 'ANDIE', progress: 45, time: '5m ago' });
    addTask({ id: 'task-3', title: 'Model retrain — NLP core', status: 'pending', priority: 'normal', owner: 'V.A.L', progress: 0, time: '12m ago' });

    // Simulate task progression
    const progressInterval = setInterval(() => {
      const state = useAndieStore.getState();
      let anyActive = false;
      state.tasks.forEach((t) => {
        if (t.status === 'active' && t.progress < 100) {
          anyActive = true;
          const next = Math.min(t.progress + Math.floor(Math.random() * 5) + 1, 100);
          state.updateTask(t.id, {
            progress: next,
            ...(next >= 100 ? { status: 'complete' } : {}),
          });
        }
        if (t.status === 'pending' && Math.random() < 0.05) {
          state.updateTask(t.id, { status: 'active', time: 'now' });
        }
      });
      if (!anyActive) clearInterval(progressInterval);
    }, 3000);
  }

  // Listen to bus events and log to Sentinel (respects commandLogging setting)
  on(Events.VOICE_INPUT, (data) => {
    if (useAndieStore.getState().settings.commandLogging) {
      addEvent({ type: 'info', message: `Voice ${data.action}`, time: 'now' });
    }
  });

  on(Events.COMMAND_RECEIVED, (data) => {
    if (useAndieStore.getState().settings.commandLogging) {
      addEvent({ type: 'warning', message: data.text, time: 'now' });
    }
  });

  on(Events.SYSTEM_RESPONSE, (data) => {
    if (useAndieStore.getState().settings.commandLogging) {
      addEvent({ type: 'info', message: `${data.from}: ${data.text}`, time: 'now' });
    }
  });

  // Register orchestrator commands
  register('ping', () => {
    addEvent({ type: 'info', message: 'Ping received', time: 'now' });
  });
}
