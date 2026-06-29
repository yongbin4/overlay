import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Icon, Spinner } from './primitives.jsx';

// Voice is wired but off by default (text-first). Flip ENABLE_VOICE to true once you want it —
// it just fills the input and submits, no other component changes.
const ENABLE_VOICE = false;
const SpeechRec =
  typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

export function CommandBar({ onSubmit, onImage, busy, placeholder, centered, seedText }) {
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);
  const inputRef = useRef(null);
  const fileRef = useRef(null);

  function pickImage(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-picking the same file
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onImage?.(reader.result, text.trim());
    reader.readAsDataURL(file); // → "data:image/...;base64,..."
  }

  // When an example chip is tapped, type its text into the bar then submit.
  useEffect(() => {
    if (!seedText) return;
    let i = 0;
    setText('');
    const id = setInterval(() => {
      i += 2;
      setText(seedText.slice(0, i));
      if (i >= seedText.length) {
        clearInterval(id);
        setTimeout(() => {
          onSubmit(seedText);
          setText('');
        }, 200);
      }
    }, 12);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedText]);

  useEffect(() => {
    if (!ENABLE_VOICE || !SpeechRec) return;
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onresult = (e) => {
      const said = e.results[0][0].transcript;
      setText(said);
      setListening(false);
      submit(said);
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    return () => rec.abort?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function submit(value) {
    const v = (value ?? text).trim();
    if (!v || busy) return;
    onSubmit(v);
    setText('');
  }

  function toggleMic() {
    if (!ENABLE_VOICE || !SpeechRec) return;
    if (listening) recRef.current?.stop();
    else {
      setListening(true);
      recRef.current?.start();
    }
  }

  return (
    <form
      className={`cmdbar ${centered ? 'cmdbar--centered' : ''}`}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input
        ref={inputRef}
        className="cmdbar__input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder || (centered ? 'Describe your situation…' : 'Tell Overlay what changed…')}
        disabled={busy}
        autoComplete="off"
        autoFocus={centered}
      />
      {onImage && (
        <>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickImage} />
          <button
            type="button"
            className="cmdbar__mic"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            title="Add a photo"
            aria-label="Add a photo"
          >
            <Icon name="camera" size={18} />
          </button>
        </>
      )}
      <button
        type="button"
        className={`cmdbar__mic ${listening ? 'cmdbar__mic--on' : ''}`}
        onClick={toggleMic}
        disabled={busy || !ENABLE_VOICE}
        title={ENABLE_VOICE ? 'Voice' : 'Voice coming soon'}
        aria-label="Voice input"
      >
        <Icon name="mic" size={18} />
      </button>
      <motion.button
        type="submit"
        className="cmdbar__send"
        whileTap={{ scale: 0.9 }}
        disabled={busy || !text.trim()}
        aria-label="Send"
      >
        {busy ? <Spinner size={16} /> : <Icon name="send" size={18} />}
      </motion.button>
    </form>
  );
}
