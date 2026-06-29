import { motion, AnimatePresence } from 'framer-motion';
import { SPRING } from '../theme/springs.js';

// Dynamic-Island-style nudge that drops from the top when the monitor agent fires. Tap the action.
export function MonitorIsland({ nudge, onAct, onDismiss }) {
  return (
    <AnimatePresence>
      {nudge && (
        <motion.div
          key={nudge.id}
          className={`monitor monitor--${nudge.tone}`}
          initial={{ y: -60, opacity: 0, scale: 0.9 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: -60, opacity: 0, scale: 0.9 }}
          transition={SPRING.island}
        >
          <span className="monitor__pulse" />
          <span className="monitor__text">{nudge.text}</span>
          {nudge.command && (
            <button className="monitor__act" onClick={() => onAct(nudge.command)}>Act</button>
          )}
          <button className="monitor__x" onClick={onDismiss} aria-label="dismiss">×</button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
