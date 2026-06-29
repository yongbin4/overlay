import { motion, AnimatePresence } from 'framer-motion';
import { SPRING } from '../../theme/springs.js';
import { Icon } from '../primitives.jsx';

function Item({ item, blockId, onToggle, changedIds }) {
  const done = item.state === 'done';
  return (
    <motion.li
      layout
      layoutId={`item-${item.id}`}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={SPRING.card}
      className={`check ${done ? 'check--done' : ''} ${changedIds?.has(item.id) ? 'pulse' : ''}`}
      onClick={() => onToggle?.(blockId, item.id)}
    >
      <motion.button
        type="button"
        className={`check__box ${done ? 'check__box--on' : ''}`}
        whileTap={{ scale: 0.85 }}
        aria-label="toggle"
      >
        {done && <Icon name="check" size={13} />}
      </motion.button>
      <span className="check__label">{item.label}</span>
      {item.tone === 'bad' && !done && <span className="check__flag" />}
    </motion.li>
  );
}

export function ChecklistBlock({ label, items = [], progressHint, blockId, onToggle, changedIds }) {
  if (!items.length) return null;
  const done = items.filter((i) => i.state === 'done').length;
  return (
    <div className="card">
      <div className="card__head">
        {label && <h2 className="card__title">{label}</h2>}
        <span className="card__hint">{progressHint || `${done} of ${items.length}`}</span>
      </div>
      <motion.ul layout className="checklist">
        <AnimatePresence initial={false}>
          {items.map((it) => (
            <Item key={it.id} item={it} blockId={blockId} onToggle={onToggle} changedIds={changedIds} />
          ))}
        </AnimatePresence>
      </motion.ul>
    </div>
  );
}
