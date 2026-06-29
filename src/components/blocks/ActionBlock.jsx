import { motion, AnimatePresence } from 'framer-motion';
import { SPRING } from '../../theme/springs.js';
import { Icon } from '../primitives.jsx';

function ActionCard({ action, onCommand, disabled }) {
  return (
    <motion.div layout layoutId={`action-${action.id}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={SPRING.card} className="fix">
      <div className="fix__main">
        <span className="fix__spark">✦</span>
        <div>
          <div className="fix__label">{action.label}</div>
          {action.detail && <div className="fix__detail-inline">{action.detail}</div>}
        </div>
      </div>
      <motion.button className="fix__accept" whileTap={{ scale: 0.95 }} disabled={disabled} onClick={() => onCommand?.(action.command || action.label)}>
        <Icon name="check" size={14} />
        Apply
      </motion.button>
    </motion.div>
  );
}

export function ActionBlock({ actions = [], onCommand, disabled }) {
  if (!actions.length) return null;
  return (
    <div className="card">
      <h2 className="card__title">Suggested</h2>
      <div className="fixes">
        <AnimatePresence initial={false}>
          {actions.map((a) => (
            <ActionCard key={a.id} action={a} onCommand={onCommand} disabled={disabled} />
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
