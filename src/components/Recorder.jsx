// src/components/Recorder.jsx
import React, { useEffect, useRef, useState } from 'react';

// WAV encoding helpers
function writeString(view, offset, string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}
function floatTo16BitPCM(view, offset, samples) {
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(
      offset + i * 2,
      s < 0 ? s * 0x8000 : s * 0x7fff,
      true
    );
  }
}
function encodeWAV(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  writeString(view, 0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true);
  writeString(view, 8, 'WAVE'); writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true);
  view.setUint16(22, 1, true); view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true);
  view.setUint16(34, 16, true); writeString(view, 36, 'data');
  view.setUint32(40, samples.length * 2, true);
  floatTo16BitPCM(view, 44, samples);
  return view;
}

export default function Recorder({ prompts, startPromptIndex, onSaveRecording, onSkip }) {
  const idx = startPromptIndex;
  const [initialized, setInitialized] = useState(false);
  const [recording, setRecording]     = useState(false);
  const [error, setError]             = useState(null);
  const [blob, setBlob]               = useState(null);
  const [timer, setTimer]             = useState(0);
  const [gain, setGain]               = useState(1);
  const [showFont, setShowFont]       = useState(false);
  const [showGain, setShowGain]       = useState(false);
  const [fontSize, setFontSize]       = useState(1.25);

  const canvasRef   = useRef(null);
  const mrRef       = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const dataRef     = useRef(null);
  const timerRef    = useRef(null);
  const frameRef    = useRef(null);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKey = e => {
      if (e.code === 'Space') {
        e.preventDefault();
        handleRecord();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      } else if (e.key.toLowerCase() === 'h') {
        e.preventDefault();
        const audio = document.getElementById('playback');
        audio && audio.play();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [blob, recording]);

  // Initialize audio on first Record click
  const initAudio = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      audioCtxRef.current = ac;

      const srcNode = ac.createMediaStreamSource(stream);
      const gainNode = ac.createGain();
      gainNode.gain.value = gain;
      srcNode.connect(gainNode);

      const analyser = ac.createAnalyser();
      analyser.fftSize = 1024;
      gainNode.connect(analyser);
      analyserRef.current = analyser;

      dataRef.current = new Float32Array(analyser.frequencyBinCount);

      const dest = ac.createMediaStreamDestination();
      gainNode.connect(dest);

      const mr = new MediaRecorder(dest.stream);
      mrRef.current = mr;
      mrRef.current.chunks = [];

      mr.onstart = () => {
        mrRef.current.chunks = [];
        setRecording(true);
        setTimer(0);
        timerRef.current = setInterval(() => setTimer(t => t + 1), 1000);
        drawMeter();
      };

      mr.ondataavailable = e => {
        if (e.data.size > 0) mrRef.current.chunks.push(e.data);
      };

      mr.onstop = async () => {
        clearInterval(timerRef.current);
        cancelAnimationFrame(frameRef.current);
        setRecording(false);

        const webmBlob = new Blob(mrRef.current.chunks, { type: 'audio/webm' });
        const buf = await webmBlob.arrayBuffer();
        const audioBuffer = await audioCtxRef.current.decodeAudioData(buf);
        const wavView = encodeWAV(audioBuffer.getChannelData(0), audioBuffer.sampleRate);
        setBlob(new Blob([wavView], { type: 'audio/wav' }));
      };

      setInitialized(true);
    } catch (e) {
      console.error('Mic init error:', e);
      setError(e);
    }
  };

  // Draw RMS bar meter
  const drawMeter = () => {
    const canvas = canvasRef.current;
    const analyser = analyserRef.current;
    const data = dataRef.current;
    if (!canvas || !analyser) return;
    const ctx = canvas.getContext('2d');

    analyser.getFloatTimeDomainData(data);
    let sum = 0;
    for (let v of data) sum += v * v;
    const rms = Math.sqrt(sum / data.length);
    const barWidth = Math.min(1, rms) * canvas.width;
    const color = rms > 0.99 ? '#c00' : '#4caf50';

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#eee';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, barWidth, canvas.height);

    frameRef.current = requestAnimationFrame(drawMeter);
  };

  const handleRecord = async () => {
    if (!initialized) await initAudio();
    if (initialized && mrRef.current) {
      recording ? mrRef.current.stop() : mrRef.current.start();
    }
  };
  const handleNext = () => { blob && onSaveRecording(blob, idx); };
  const handleSkip = () => { recording && mrRef.current.stop(); onSkip(idx); };

  if (error) return <div style={{ color: 'red', textAlign: 'center' }}>Mic access denied.</div>;

  // Before mic access
  if (!initialized) {
    return (
      <div style={{ textAlign: 'center', marginTop: '2rem' }}>
        <button
          onClick={handleRecord}
          style={{
            padding: '12px 24px',
            fontSize: '1.125rem',
            borderRadius: 9999,
            background: '#4caf50',
            color: '#fff',
            border: 'none',
            cursor: 'pointer'
          }}
        >
          Start Recording
        </button>
      </div>
    );
  }

  if (idx >= prompts.length) {
    return <div style={{ textAlign: 'center' }}>Done—all set!</div>;
  }

  return (
    <div style={{ padding: '0 1rem' }}>
      <div style={{ maxWidth: '100%', margin: '0 auto', textAlign: 'center' }}>

        {/* Prompt Card */}
        <div style={{
          background: '#fff',
          borderRadius: 8,
          padding: 16,
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
          fontSize: `${fontSize}rem`,
          lineHeight: 1.4,
          color: '#333',
          textAlign: 'center',
        }}>
          {prompts[idx].text}
        </div>

        {/* Sliders & Toggles Row */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: 12,
          marginBottom: 24,
        }}>
          {/* Left: Input level slider */}
          {showGain && (
            <input
              type="range"
              min="0.1"
              max="2"
              step="0.1"
              value={gain}
              onChange={e => setGain(parseFloat(e.target.value))}
              style={{ width: 200 }}
            />
          )}

          {/* Center: Toggles */}
          <div>
            <button onClick={() => setShowGain(g => !g)} style={{ marginRight: 8 }}>
              Input level
            </button>
            <button onClick={() => setShowFont(f => !f)}>
              Font size
            </button>
          </div>

          {/* Right: Font size slider */}
          {showFont && (
            <input
              type="range"
              min="1"
              max="5"
              step="0.1"
              value={fontSize}
              onChange={e => setFontSize(parseFloat(e.target.value))}
              style={{ width: 200 }}
            />
          )}
        </div>

        {/* Controls */}
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 24,
          marginBottom: 32
        }}>
          <button
            onClick={handleRecord}
            style={{
              padding: '12px 24px',
              fontSize: '1rem',
              borderRadius: 9999,
              background: recording ? '#c00' : '#e22',
              color: '#fff',
              border: 'none'
            }}
          >
            {recording ? 'Stop' : 'Record'}
          </button>

          {blob ? (
            <button
              onClick={handleNext}
              style={{
                padding: '12px 24px',
                fontSize: '1rem',
                borderRadius: 9999,
                background: '#2196f3',
                color: '#fff',
                border: 'none'
              }}
            >
              Next
            </button>
          ) : (
            <button
              onClick={handleSkip}
              style={{
                padding: '12px 24px',
                fontSize: '1rem',
                borderRadius: 9999,
                background: '#999',
                color: '#fff',
                border: 'none'
              }}
            >
              Skip
            </button>
          )}

          <div style={{ fontVariantNumeric: 'tabular-nums' }}>{timer}s</div>
        </div>

        {/* Meter */}
        <canvas
          ref={canvasRef}
          width={400}
          height={20}
          style={{ display: 'block', margin: '0 auto 16px', borderRadius: 4 }}
        />

        {/* Playback */}
        {blob && (
          <audio
            id="playback"
            controls
            src={URL.createObjectURL(blob)}
            style={{ display: 'block', margin: '0 auto' }}
          />
        )}

      </div>
    </div>
  );
}