import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// The agent-stage ticker shown during generation: Interpreting… → Composing… → Ready.
const STAGES = ['Interpreting', 'Composing', 'Ready'];

export function StageLine({ active }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!active) return;
    setI(0);
    const t1 = setTimeout(() => setI(1), 650);
    return () => clearTimeout(t1);
  }, [active]);

  // when generation ends, jump to "Ready"
  useEffect(() => {
    if (!active) setI(2);
  }, [active]);

  const label = STAGES[i];
  return (
    <div className="stageline">
      <AnimatePresence mode="wait">
        <motion.span
          key={label}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.25 }}
          className="stageline__text"
        >
          <span className={`stageline__spinner ${i === 2 ? 'stageline__spinner--done' : ''}`}>{i === 2 ? '✓' : '◐'}</span>
          {label}…
        </motion.span>
      </AnimatePresence>
    </div>
  );
}
