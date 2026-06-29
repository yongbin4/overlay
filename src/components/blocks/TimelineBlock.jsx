import { motion, AnimatePresence } from 'framer-motion';
import { SPRING } from '../../theme/springs.js';
import { fmtClock } from '../../lib/time.js';

const STATE_TONE = { todo: 'todo', active: 'active', done: 'done', blocked: 'blocked' };

function Step({ step, changedIds }) {
  const st = STATE_TONE[step.state] || 'todo';
  return (
    <motion.li
      layout
      layoutId={`step-${step.id}`}
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 8 }}
      transition={SPRING.card}
      className={`step step--${st} ${changedIds?.has(step.id) ? 'pulse' : ''}`}
    >
      <div className="step__rail">
        <span className={`step__dot ${step.state === 'active' ? 'step__dot--active' : ''} ${step.state === 'done' ? 'step__dot--done' : ''}`} />
      </div>
      <div className="step__body">
        <div className="step__row">
          {step.at && <span className="step__time tabnum">{fmtClock(step.at)}</span>}
          <span className={`step__title ${step.state === 'done' ? 'step__title--done' : ''}`}>{step.title}</span>
        </div>
        <div className="step__meta">
          {step.durationMin > 0 && <span className="step__dur">{step.durationMin}m</span>}
          {step.state === 'blocked' && <span className="step__flag">blocked</span>}
        </div>
      </div>
    </motion.li>
  );
}

export function TimelineBlock({ label, steps = [], changedIds }) {
  if (!steps.length) return null;
  const sorted = [...steps].sort((a, b) => (Date.parse(a.at) || 0) - (Date.parse(b.at) || 0));
  return (
    <div className="card">
      {label && <h2 className="card__title">{label}</h2>}
      <motion.ol layout className="timeline">
        <AnimatePresence initial={false}>
          {sorted.map((s) => (
            <Step key={s.id} step={s} changedIds={changedIds} />
          ))}
        </AnimatePresence>
      </motion.ol>
    </div>
  );
}
