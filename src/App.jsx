import React, { useEffect, useState } from 'react';
import Recorder from './components/Recorder.jsx';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytes }               from 'firebase/storage';
import { db, storage }                    from './main.jsx';

export default function App() {
  const [rawId,     setRawId]    = useState('');
  const [speakerId, setSpeakerId] = useState('');
  const [prompts,   setPrompts]   = useState([]);
  const [startIdx,  setStartIdx]  = useState(0);
  const total      = prompts.length;

  // Load prompts & progress when speakerId is set
  useEffect(() => {
    if (!speakerId) return;
    (async () => {
      try {
        const mSnap = await getDoc(doc(db, 'config', 'prompts'));
        const master = mSnap.exists() ? mSnap.data().prompts : [];
        const sSnap  = await getDoc(doc(db, 'speakers', speakerId));
        if (!sSnap.exists()) {
          await setDoc(doc(db, 'speakers', speakerId), { prompts: master, progress: 0 });
          setPrompts(master);
          setStartIdx(0);
        } else {
          const { prompts: ps, progress } = sSnap.data();
          setPrompts(ps);
          setStartIdx(progress);
        }
      } catch (e) {
        console.error(e);
        alert('Could not load prompts.');
      }
    })();
  }, [speakerId]);

  const handleSave = async (wav, idx) => {
    await updateDoc(doc(db, 'speakers', speakerId), { progress: idx + 1 });
    setStartIdx(idx + 1);
    const pid = prompts[idx].id;
    try {
      await uploadBytes(ref(storage, `recordings/${speakerId}/${pid}.wav`), wav);
    } catch (e) {
      console.warn('Upload failed', e);
    }
  };
  const handleSkip = async idx => {
    await updateDoc(doc(db, 'speakers', speakerId), { progress: idx + 1 });
    setStartIdx(idx + 1);
  };

  const wrapper = { display: 'flex', justifyContent: 'center', padding: '2rem' };
  const inner   = { maxWidth: 1200, width: '100%' };

  // --- Speaker ID entry screen ---
  if (!speakerId) {
    const submit = e => {
      e.preventDefault();
      const candidate = rawId.trim().toUpperCase();
      if (!candidate) return alert('Please enter a Speaker ID.');
      setSpeakerId(candidate);
    };

    return (
      <div style={wrapper}>
        <div style={inner}>
          <form onSubmit={submit}>
            <h1>Enter your Speaker ID</h1>
            <input
              type="text"
              value={rawId}
              onChange={e => setRawId(e.target.value.toUpperCase())}  // force uppercase
              placeholder="e.g. SPK001"
              style={{ fontSize: '1rem', padding: '0.5rem', marginRight: '0.5rem' }}
            />
            <button
              type="submit"
              style={{ padding: '0.5rem 1rem', fontSize: '1rem' }}
            >
              Submit
            </button>
          </form>
        </div>
      </div>
    );
  }

  // --- Loading prompts ---
  if (!prompts.length) {
    return (
      <div style={wrapper}>
        <div style={inner}>Loading prompts…</div>
      </div>
    );
  }

  // --- Recording UI ---
  return (
    <div style={wrapper}>
      <div style={inner}>
        <h1 style={{ margin: 0 }}>UK Non-Native Speech</h1>
        <h2 style={{ marginTop: 8, marginBottom: 4 }}>
          Speaker: {speakerId}
        </h2>

        {/* Progress bar under Speaker ID */}
        <div style={{
          position: 'relative',
          height: 12,
          background: '#eee',
          borderRadius: 6,
          overflow: 'hidden',
          marginBottom: 24
        }}>
          <div style={{
            width: `${(startIdx / total) * 100}%`,
            height: '100%',
            background: '#4caf50'
          }} />
          <div style={{
            position: 'absolute',
            top: 0, left: 0, right: 0, bottom: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '0.8rem',
            color: '#333',
            fontVariantNumeric: 'tabular-nums'
          }}>
            Prompt {startIdx + 1} of {total}
          </div>
        </div>

        <Recorder
          prompts={prompts}
          startPromptIndex={startIdx}
          onSaveRecording={handleSave}
          onSkip={handleSkip}
        />
      </div>
    </div>
  );
}