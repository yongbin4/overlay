import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { SPRING } from '../../theme/springs.js';
import { SevDot } from '../primitives.jsx';

const sev = (s) => ({ critical: 3, warn: 2, info: 1 }[s] || 0);

function AlertRow({ alert, changedIds }) {
  const [open, setOpen] = useState(alert.severity === 'critical');
  return (
    <motion.div
      layout
      layoutId={`alert-${alert.id}`}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={SPRING.card}
      className={`alert alert--${alert.severity} ${changedIds?.has(alert.id) ? 'pulse' : ''}`}
      onClick={() => setOpen((o) => !o)}
    >
      <div className="alert__head">
        <SevDot severity={alert.severity} />
        <span className="alert__title">{alert.title}</span>
      </div>
      <AnimatePresence initial={false}>
        {open && alert.body && (
          <motion.div className="alert__body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={SPRING.expand}>
            {alert.body}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function AlertBlock({ alerts = [], changedIds }) {
  if (!alerts.length) return null;
  const sorted = [...alerts].sort((a, b) => sev(b.severity) - sev(a.severity));
  return (
    <div className="alerts">
      <AnimatePresence initial={false}>
        {sorted.map((a) => (
          <AlertRow key={a.id} alert={a} changedIds={changedIds} />
        ))}
      </AnimatePresence>
    </div>
  );
}
