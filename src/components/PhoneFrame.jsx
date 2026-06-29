import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useState } from 'react';
import { SPRING } from '../theme/springs.js';
import { fmtStatusClock } from '../lib/time.js';
import { Spinner } from './primitives.jsx';

function StatusBar() {
  const [clock, setClock] = useState(() => fmtStatusClock());
  useEffect(() => {
    const id = setInterval(() => setClock(fmtStatusClock()), 10000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="statusbar">
      <span className="statusbar__time tabnum">{clock}</span>
      <div className="statusbar__right">
        <Signal />
        <Wifi />
        <Battery />
      </div>
    </div>
  );
}

// The Dynamic-Island pill: idle = brand dot; replanning = animated "Replanning…" with spinner.
function DynamicIsland({ status }) {
  const replanning = status === 'replanning';
  return (
    <motion.div
      className="island"
      layout
      transition={SPRING.island}
      animate={{ width: replanning ? 184 : 116 }}
    >
      <AnimatePresence mode="wait" initial={false}>
        {replanning ? (
          <motion.div key="re" className="island__content" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Spinner size={12} />
            <span>Replanning…</span>
          </motion.div>
        ) : (
          <motion.div key="idle" className="island__content" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <span className="island__cam" />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function PhoneFrame({ status, children }) {
  return (
    <div className="stage">
      <div className="phone">
        <div className="phone__glare" />
        <DynamicIsland status={status} />
        <div className="phone__screen">
          <StatusBar />
          <div className="phone__scroll">{children}</div>
          <div className="phone__home" />
        </div>
      </div>
    </div>
  );
}

const Signal = () => (
  <svg width="17" height="11" viewBox="0 0 17 11" fill="currentColor"><rect x="0" y="7" width="3" height="4" rx="1" /><rect x="4.5" y="5" width="3" height="6" rx="1" /><rect x="9" y="2.5" width="3" height="8.5" rx="1" /><rect x="13.5" y="0" width="3" height="11" rx="1" /></svg>
);
const Wifi = () => (
  <svg width="16" height="11" viewBox="0 0 16 11" fill="currentColor"><path d="M8 2.2c2.7 0 5.1 1 6.9 2.7l-1.4 1.5A8 8 0 008 4.2 8 8 0 002.5 6.4L1.1 4.9A9.9 9.9 0 018 2.2z" /><path d="M8 6.1c1.5 0 2.9.6 3.9 1.6L8 11 4.1 7.7A5.7 5.7 0 018 6.1z" /></svg>
);
const Battery = () => (
  <svg width="26" height="12" viewBox="0 0 26 12" fill="none"><rect x="0.5" y="0.5" width="21" height="11" rx="3" stroke="currentColor" opacity="0.5" /><rect x="2" y="2" width="16" height="8" rx="1.6" fill="currentColor" /><rect x="23" y="3.5" width="2" height="5" rx="1" fill="currentColor" opacity="0.5" /></svg>
);
