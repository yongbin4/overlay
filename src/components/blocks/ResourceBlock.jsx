import { motion } from 'framer-motion';
import { SPRING } from '../../theme/springs.js';
import { positionOnAxis, pct, fmtClock } from '../../lib/time.js';
import { toneVar } from '../primitives.jsx';

// Meters mode: simple capacity bars.
function Meters({ meters }) {
  return (
    <div className="meters">
      {meters.map((m) => {
        const frac = m.total ? Math.max(0, Math.min(1, m.used / m.total)) : 0;
        return (
          <div className="meter" key={m.id}>
            <div className="meter__head">
              <span className="meter__label">{m.label}</span>
              <span className="meter__val tabnum">{m.used}/{m.total}</span>
            </div>
            <div className="meter__track">
              <motion.div className="meter__fill" style={{ background: toneVar(m.tone) }} initial={{ width: 0 }} animate={{ width: `${frac * 100}%` }} transition={SPRING.bar} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Lanes mode: gantt bars on a shared time axis.
function Lanes({ lanes, window, now }) {
  const nowPos = positionOnAxis(new Date(now).toISOString(), window);
  return (
    <div className="board">
      <div className="board__nowline" style={{ left: pct(nowPos) }} />
      {lanes.map((lane) => (
        <div className="lane" key={lane.id}>
          <div className="lane__head"><span className="lane__label">{lane.label}</span></div>
          <div className="lane__track">
            {(lane.bars || []).map((bar) => {
              const left = positionOnAxis(bar.startAt, window);
              const right = positionOnAxis(bar.endAt, window);
              return (
                <motion.div key={bar.id} layout layoutId={`bar-${bar.id}`} className={`bar ${bar.conflict ? 'bar--conflict' : ''}`} initial={{ opacity: 0 }} animate={{ opacity: 1, left: pct(left), width: pct(Math.max(0.02, right - left)) }} transition={SPRING.bar} title={`${bar.label} · ${fmtClock(bar.startAt)}`}>
                  <span className="bar__label">{bar.label}</span>
                </motion.div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ResourceBlock({ mode, meters = [], lanes = [], window, now }) {
  const hasMeters = mode === 'meters' || (meters.length && !lanes.length);
  if (hasMeters) {
    if (!meters.length) return null;
    return (
      <div className="card">
        <h2 className="card__title">Resources</h2>
        <Meters meters={meters} />
      </div>
    );
  }
  if (!lanes.length) return null;
  return (
    <div className="card">
      <h2 className="card__title">Resources</h2>
      <Lanes lanes={lanes} window={window || {}} now={now} />
    </div>
  );
}
