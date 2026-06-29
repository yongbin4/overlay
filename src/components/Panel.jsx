import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { SPRING } from '../theme/springs.js';
import { RiskBadge } from './primitives.jsx';
import { BlockBody } from './BlockHost.jsx';

const BLOCK_BUDGET = 4;

const containerVariants = { hidden: {}, show: { transition: { staggerChildren: 0.09 } } };
const blockVariants = {
  hidden: { opacity: 0, y: 14, scale: 0.96, filter: 'blur(4px)' },
  show: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', transition: SPRING.card },
};

export function Panel({ panel, phase, now, changedIds, onCommand, onToggle, busy }) {
  const [showAll, setShowAll] = useState(false);
  const blocks = [...(panel.blocks || [])].sort((a, b) => a.order - b.order);
  const visible = showAll ? blocks : blocks.slice(0, BLOCK_BUDGET);
  const hidden = blocks.length - visible.length;

  return (
    <motion.div
      key={panel.meta.panelId + ':' + phase}
      className="screen"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {/* situation pill — owns global context so blocks never repeat it */}
      <motion.div variants={blockVariants} className="situation">
        <div className="situation__left">
          <span className="situation__dot" />
          <div>
            <div className="situation__title">{panel.meta.title}</div>
            {panel.situation.summary && <div className="situation__sub">{panel.situation.summary}</div>}
          </div>
        </div>
        <RiskBadge level={panel.risk} />
      </motion.div>

      <AnimatePresence initial={false}>
        {visible.map((b) => (
          <motion.div
            key={b.id}
            layout
            layoutId={`block-${b.id}`}
            variants={blockVariants}
            exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
            className={`block block--${b.emphasis} ${changedIds?.has(b.id) ? 'pulse' : ''}`}
          >
            <BlockBody block={b} now={now} changedIds={changedIds} onCommand={onCommand} onToggle={onToggle} busy={busy} />
          </motion.div>
        ))}
      </AnimatePresence>

      {hidden > 0 && (
        <motion.button variants={blockVariants} className="more-row" onClick={() => setShowAll(true)}>
          ＋{hidden} more
        </motion.button>
      )}

      <div className="screen__spacer" />
    </motion.div>
  );
}
