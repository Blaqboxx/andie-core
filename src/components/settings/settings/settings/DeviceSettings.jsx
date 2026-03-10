import { useState, useEffect, useCallback, useRef } from 'react';
import useAndieStore from '../../store/useAndieStore';

// ─── Device enumeration ─────────────────────────────────
async function enumerateDevices() {
  try {
    // Prompt permission so labels are visible
    const tempStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    tempStream.getTracks().forEach((t) => t.stop());
  } catch { /* permission denied — labels may be blank */ }

  const raw = await navigator.mediaDevices.enumerateDevices();
  const grouped = { audioinput: [], audiooutput: [], videoinput: [] };

  for (const d of raw) {
    if (grouped[d.kind]) {
      grouped[d.kind].push({ deviceId: d.deviceId, label: d.label || `${d.kind} ${grouped[d.kind].length + 1}` });
    }
  }
  return grouped;
}

// ─── Test helpers ───────────────────────────────────────
function testMic(deviceId, setLevel) {
  return navigator.mediaDevices
    .getUserMedia({ audio: { deviceId: deviceId ? { exact: deviceId } : undefined } })
    .then((stream) => {
      const ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      let running = true;

      function tick() {
        if (!running) return;
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        setLevel(Math.min(100, Math.round(avg * 2)));
        requestAnimationFrame(tick);
      }
      tick();

      // Auto-stop after 4 seconds
      setTimeout(() => {
        running = false;
        stream.getTracks().forEach((t) => t.stop());
        ctx.close();
        setLevel(0);
      }, 4000);
    });
}

function testSpeaker() {
  const ctx = new AudioContext();
  const osc = ctx.createOscillator();
  osc.frequency.value = 440;
  osc.connect(ctx.destination);
  osc.start();
  setTimeout(() => { osc.stop(); ctx.close(); }, 800);
}

export default function DeviceSettings() {
  const selectedMic = useAndieStore((s) => s.selectedMic);
  const selectedSpeaker = useAndieStore((s) => s.selectedSpeaker);
  const selectedCamera = useAndieStore((s) => s.selectedCamera);
  const devices = useAndieStore((s) => s.availableDevices);
  const setDevice = useAndieStore((s) => s.setDevice);
  const setAvailableDevices = useAndieStore((s) => s.setAvailableDevices);

  const [micLevel, setMicLevel] = useState(0);
  const [camPreview, setCamPreview] = useState(false);
  const previewRef = useRef(null);
  const previewStreamRef = useRef(null);

  // Enumerate on mount
  useEffect(() => {
    enumerateDevices().then(setAvailableDevices);

    // Re-enumerate when devices change (plug/unplug)
    const handler = () => enumerateDevices().then(setAvailableDevices);
    navigator.mediaDevices.addEventListener('devicechange', handler);
    return () => navigator.mediaDevices.removeEventListener('devicechange', handler);
  }, [setAvailableDevices]);

  // Camera preview
  const toggleCamPreview = useCallback(async () => {
    if (camPreview) {
      if (previewStreamRef.current) {
        previewStreamRef.current.getTracks().forEach((t) => t.stop());
        previewStreamRef.current = null;
      }
      if (previewRef.current) previewRef.current.srcObject = null;
      setCamPreview(false);
    } else {
      try {
        const constraints = { video: selectedCamera && selectedCamera !== 'default' ? { deviceId: { exact: selectedCamera } } : true };
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        previewStreamRef.current = stream;
        if (previewRef.current) previewRef.current.srcObject = stream;
        setCamPreview(true);

        // Auto-stop after 8s
        setTimeout(() => {
          if (previewStreamRef.current) {
            previewStreamRef.current.getTracks().forEach((t) => t.stop());
            previewStreamRef.current = null;
          }
          if (previewRef.current) previewRef.current.srcObject = null;
          setCamPreview(false);
        }, 8000);
      } catch (err) {
        console.warn('[Devices] Camera preview failed:', err.message);
      }
    }
  }, [camPreview, selectedCamera]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (previewStreamRef.current) {
        previewStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  return (
    <div className="settings-tab">
      {/* ─── Audio Input ────────────────────────────────── */}
      <div className="setting-group">
        <h3 className="setting-group__title">🎤 Audio Input</h3>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Microphone</span>
            <span className="setting-row__desc">Select input device for V.A.L voice</span>
          </div>
          <select
            className="setting-select"
            value={selectedMic}
            onChange={(e) => setDevice('selectedMic', e.target.value)}
          >
            <option value="default">System Default</option>
            {devices.audioinput.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>{d.label}</option>
            ))}
          </select>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Test Microphone</span>
            <span className="setting-row__desc">{micLevel > 0 ? `Signal level: ${micLevel}%` : 'Tap to test — listens for 4 seconds'}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {micLevel > 0 && (
              <div style={{
                width: '80px', height: '6px', background: '#222', borderRadius: '3px', overflow: 'hidden'
              }}>
                <div style={{
                  width: `${micLevel}%`, height: '100%',
                  background: micLevel > 60 ? '#00ff88' : micLevel > 30 ? '#ffbb00' : '#ff4444',
                  transition: 'width 0.1s',
                }} />
              </div>
            )}
            <button
              className="setting-select"
              style={{ cursor: 'pointer' }}
              onClick={() => testMic(selectedMic === 'default' ? undefined : selectedMic, setMicLevel)}
              disabled={micLevel > 0}
            >
              {micLevel > 0 ? 'Listening…' : '🎙 Test'}
            </button>
          </div>
        </div>
      </div>

      {/* ─── Audio Output ───────────────────────────────── */}
      <div className="setting-group">
        <h3 className="setting-group__title">🔊 Audio Output</h3>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Speaker</span>
            <span className="setting-row__desc">Output device for ANDIE speech</span>
          </div>
          <select
            className="setting-select"
            value={selectedSpeaker}
            onChange={(e) => setDevice('selectedSpeaker', e.target.value)}
          >
            <option value="default">System Default</option>
            {devices.audiooutput.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>{d.label}</option>
            ))}
          </select>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Test Speaker</span>
            <span className="setting-row__desc">Plays a short 440Hz tone</span>
          </div>
          <button
            className="setting-select"
            style={{ cursor: 'pointer' }}
            onClick={testSpeaker}
          >
            🔊 Test
          </button>
        </div>
      </div>

      {/* ─── Video Input ────────────────────────────────── */}
      <div className="setting-group">
        <h3 className="setting-group__title">🎥 Video Input</h3>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Camera</span>
            <span className="setting-row__desc">Select video source for surveillance grid</span>
          </div>
          <select
            className="setting-select"
            value={selectedCamera}
            onChange={(e) => setDevice('selectedCamera', e.target.value)}
          >
            <option value="default">System Default</option>
            {devices.videoinput.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>{d.label}</option>
            ))}
          </select>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Camera Preview</span>
            <span className="setting-row__desc">{camPreview ? 'Live — auto-stops in 8s' : 'Tap to preview selected camera'}</span>
          </div>
          <button
            className="setting-select"
            style={{ cursor: 'pointer' }}
            onClick={toggleCamPreview}
          >
            {camPreview ? '■ Stop' : '🎥 Preview'}
          </button>
        </div>

        {camPreview && (
          <div style={{
            marginTop: '12px', borderRadius: '8px', overflow: 'hidden',
            border: '1px solid rgba(0,255,136,0.2)', maxWidth: '320px',
          }}>
            <video
              ref={previewRef}
              autoPlay
              playsInline
              muted
              style={{ width: '100%', display: 'block', background: '#111' }}
            />
          </div>
        )}
      </div>

      {/* ─── Device Status ──────────────────────────────── */}
      <div className="setting-group">
        <h3 className="setting-group__title">Device Status</h3>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Microphones Detected</span>
          </div>
          <div className="setting-status">
            <span className={`setting-status__dot setting-status__dot--${devices.audioinput.length > 0 ? 'online' : 'offline'}`} />
            <span className="setting-status__text">{devices.audioinput.length} found</span>
          </div>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Speakers Detected</span>
          </div>
          <div className="setting-status">
            <span className={`setting-status__dot setting-status__dot--${devices.audiooutput.length > 0 ? 'online' : 'offline'}`} />
            <span className="setting-status__text">{devices.audiooutput.length} found</span>
          </div>
        </div>

        <div className="setting-row">
          <div className="setting-row__label">
            <span className="setting-row__name">Cameras Detected</span>
          </div>
          <div className="setting-status">
            <span className={`setting-status__dot setting-status__dot--${devices.videoinput.length > 0 ? 'online' : 'offline'}`} />
            <span className="setting-status__text">{devices.videoinput.length} found</span>
          </div>
        </div>
      </div>
    </div>
  );
}
