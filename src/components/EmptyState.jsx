import { motion } from 'framer-motion';
import { EXAMPLES } from '../lib/examples.js';

// First-run prompt-forward screen. No dashboard until the user types.
export function EmptyState({ onPick }) {
  return (
    <motion.div className="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.3 }}>
      <motion.div
        className="empty__mark"
        animate={{ opacity: [0.6, 1, 0.6] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
      >
        ◐
      </motion.div>
      <div className="empty__word">Overlay</div>
      <h1 className="empty__h1">What's the situation?</h1>
      <p className="empty__sub">Describe anything with a deadline. Overlay builds you a control panel for it.</p>

      <div className="empty__chips">
        {EXAMPLES.map((ex) => (
          <motion.button
            key={ex.label}
            className="example-chip"
            whileTap={{ scale: 0.95 }}
            onClick={() => onPick(ex.text)}
          >
            <span className="example-chip__icon">{ex.icon}</span>
            {ex.label}
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
}
