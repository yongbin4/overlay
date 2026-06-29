import { motion } from 'framer-motion';
import { SPRING } from '../../theme/springs.js';
import { toneVar } from '../primitives.jsx';

export function ProgressBlock({ label, value = 0, valueLabel, tone = 'neutral', segments = [] }) {
  const pct = Math.max(0, Math.min(1, value));
  return (
    <div className="card">
      <div className="card__head">
        {label && <h2 className="card__title">{label}</h2>}
        <span className="card__hint tabnum">{valueLabel || `${Math.round(pct * 100)}%`}</span>
      </div>
      <div className="progressbar">
        <motion.div className="progressbar__fill" style={{ background: toneVar(tone) }} initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} transition={SPRING.bar} />
      </div>
      {segments.length > 0 && (
        <div className="progress-segs">
          {segments.map((s) => (
            <div className="progress-seg" key={s.id}>
              <span className="progress-seg__label">{s.label}</span>
              <span className="progress-seg__val tabnum">{Math.round((s.value || 0) * 100)}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
