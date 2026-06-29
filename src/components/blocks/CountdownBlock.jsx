import { motion, AnimatePresence } from 'framer-motion';
import { SPRING } from '../../theme/springs.js';
import { fmtCountdown, fmtClock } from '../../lib/time.js';

// Live ticking targets. The value flips vertically each second (Live-Activity feel).
function Target({ target, now }) {
  const tone = target.tone || 'neutral';
  const value = fmtCountdown(target.at, now);
  return (
    <div className={`cd ${tone !== 'neutral' ? `cd--${tone}` : ''}`}>
      <div className="cd__label">{target.label}</div>
      <div className="cd__value tabnum">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={value} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} transition={SPRING.tick}>
            {value}
          </motion.span>
        </AnimatePresence>
      </div>
      <div className="cd__at">{fmtClock(target.at)}</div>
    </div>
  );
}

export function CountdownBlock({ targets = [], now }) {
  if (!targets.length) return null;
  return (
    <div className="card">
      <div className="countdown">
        {targets.slice(0, 3).map((t) => (
          <Target key={t.id} target={t} now={now} />
        ))}
      </div>
    </div>
  );
}
