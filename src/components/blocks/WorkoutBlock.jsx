import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { SPRING, REDUCE } from '../../theme/springs.js';
import { Icon } from '../primitives.jsx';

const STATUS = { IDLE: 'idle', RUNNING: 'running', PAUSED: 'paused', DONE: 'done' };
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const remainingSecs = (endsAt, now) => (endsAt == null ? 0 : Math.max(0, Math.ceil((endsAt - now) / 1000)));

const bigLabel = (step) => (!step ? '' : step.kind === 'rest' ? 'REST' : (step.label || 'WORK').toUpperCase());
const subLabel = (step) => (!step || step.kind === 'rest' ? '' : step.sets ? `set ${step.setIndex} of ${step.sets}` : '');
function upNext(steps, i) {
  const n = steps[i + 1];
  if (!n) return 'last one — finish strong';
  return n.kind === 'rest' ? `up next · rest ${n.sec}s` : `up next · ${n.label} ${n.reps || ''} reps`.trim();
}
function restFraction(step, secsLeft) {
  if (!step || step.kind !== 'rest' || !step.sec) return 0;
  return 1 - secsLeft / step.sec;
}

function useWorkoutMachine(steps, now) {
  const [status, setStatus] = useState(STATUS.IDLE);
  const [index, setIndex] = useState(0);
  const [endsAt, setEndsAt] = useState(null);
  const [frozenLeft, setFrozenLeft] = useState(null);

  const step = steps[index] ?? null;
  const isRest = step?.kind === 'rest';
  const secondsRemaining = isRest
    ? (status === STATUS.PAUSED ? (frozenLeft ?? 0) : remainingSecs(endsAt, now))
    : null;

  function goTo(nextIndex) {
    if (nextIndex >= steps.length) {
      setStatus(STATUS.DONE);
      setEndsAt(null);
      setIndex(steps.length);
      navigator.vibrate?.(30);
      return;
    }
    const next = steps[nextIndex];
    setIndex(nextIndex);
    setEndsAt(next.kind === 'rest' ? now + (next.sec || 0) * 1000 : null);
  }
  function start() { setStatus(STATUS.RUNNING); goTo(0); }
  function advance() { goTo(index + 1); }
  function pause() { if (isRest) setFrozenLeft(remainingSecs(endsAt, now)); setStatus(STATUS.PAUSED); }
  function resume() { if (isRest && frozenLeft != null) setEndsAt(now + frozenLeft * 1000); setFrozenLeft(null); setStatus(STATUS.RUNNING); }
  function reset() { setStatus(STATUS.IDLE); setIndex(0); setEndsAt(null); setFrozenLeft(null); }

  // Auto-advance when a rest hits 0. Keyed on `now`, so a backgrounded tab catches up on return.
  useEffect(() => {
    if (status !== STATUS.RUNNING || !isRest) return;
    if (remainingSecs(endsAt, now) <= 0) { navigator.vibrate?.(30); goTo(index + 1); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, status, isRest, endsAt, index]);

  return { status, index, step, isRest, secondsRemaining, start, advance, pause, resume, reset };
}

function Complete({ label, onReset }) {
  return (
    <motion.div className="card workout workout--done" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.card}>
      <motion.div className="workout__seal" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING.tick}>
        <Icon name="check" size={26} />
      </motion.div>
      <div className="workout__doneLabel">Workout complete</div>
      <div className="workout__doneSub">{label} · nice work</div>
      <button className="workout__link" onClick={onReset}>Start again</button>
    </motion.div>
  );
}

function SegmentProgress({ steps, index, isRest, fraction }) {
  return (
    <div className="workout__segs" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={index}>
      {steps.map((s, i) => {
        const fill = i < index ? 1 : i > index ? 0 : isRest ? fraction : 0.5;
        return (
          <span key={s.id} className={`seg seg--${s.kind} ${i === index ? 'seg--active' : ''}`}>
            <motion.span className="seg__fill" animate={{ scaleX: fill }}
              transition={i === index && isRest ? { duration: REDUCE ? 0 : 0.9, ease: 'linear' } : SPRING.bar}
              style={{ originX: 0 }} />
          </span>
        );
      })}
    </div>
  );
}

// The exId is the middle of a step id: "st_<exId>_s2", "st_<exId>_s2_rest", "st_<exId>_rest".
function exIdOfStep(step) {
  if (!step?.id) return null;
  const m = /^st_(.+?)(?:_s\d+)?(?:_rest)?$/.exec(step.id);
  return m ? m[1] : null;
}

const fmtRest = (sec) => (sec >= 60 ? `${Math.round(sec / 60)}m` : `${sec}s`);

function ExerciseList({ exercises, activeExId, status }) {
  if (!exercises.length) return null;
  const hasExerciseRest = exercises.some((e) => e.restAfterSec > 0);
  return (
    <div className="exlist">
      {exercises.map((ex) => {
        const active = status !== STATUS.IDLE && ex.id === activeExId;
        return (
          <div className={`exrow ${active ? 'exrow--active' : ''}`} key={ex.id}>
            <span className="exrow__mark">{active ? '▸' : ''}</span>
            <span className="exrow__name">{ex.name}</span>
            <span className="exrow__meta tabnum">
              {ex.reps ? `${ex.reps}×${ex.sets}` : `${ex.sets} sets`}
              {ex.restBetweenSetsSec > 0 && <span className="exrow__rest"> · {fmtRest(ex.restBetweenSetsSec)} rest</span>}
            </span>
          </div>
        );
      })}
      {hasExerciseRest && (
        <div className="exlist__foot">{fmtRest(Math.max(...exercises.map((e) => e.restAfterSec)))} between exercises</div>
      )}
    </div>
  );
}

export function WorkoutBlock({ steps = [], exercises = [], label = 'Workout', startCommand = '', completeCommand = '', now, onCommand }) {
  const m = useWorkoutMachine(steps, now);
  const { status, index, step, isRest, secondsRemaining } = m;

  const started = useRef(false);
  useEffect(() => {
    if (status === STATUS.RUNNING && !started.current) { started.current = true; if (startCommand) onCommand?.(startCommand); }
    if (status === STATUS.DONE && completeCommand) onCommand?.(completeCommand);
    if (status === STATUS.IDLE) started.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  if (!steps.length) return null;
  if (status === STATUS.DONE) return <Complete label={label} onReset={m.reset} />;

  let primary;
  if (status === STATUS.IDLE) primary = { text: 'Start', icon: 'bolt', on: m.start };
  else if (status === STATUS.PAUSED) primary = { text: 'Resume', icon: 'bolt', on: m.resume };
  else if (isRest) primary = { text: 'Skip rest', icon: 'clock', on: m.advance };
  else primary = { text: 'Done set', icon: 'check', on: m.advance };

  return (
    <div className="card workout">
      <div className="card__head">
        <h2 className="card__title">{label}</h2>
        <span className="card__hint tabnum">step {Math.min(index + 1, steps.length)} of {steps.length}</span>
      </div>

      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={bigLabel(step)} className={`workout__label ${isRest ? 'workout__label--rest' : ''}`}
          initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }} transition={SPRING.card}>
          {bigLabel(step)}{subLabel(step) && <small className="workout__sublabel">{subLabel(step)}</small>}
        </motion.div>
      </AnimatePresence>

      <div className="workout__value tabnum" aria-live="polite">
        {isRest ? (
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={secondsRemaining} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} transition={SPRING.tick}>
              {mmss(secondsRemaining)}
            </motion.span>
          </AnimatePresence>
        ) : (
          <span className="workout__reps">{step?.reps || '—'}<small> reps</small></span>
        )}
      </div>

      <motion.button className={`workout__cta ${isRest && status === STATUS.RUNNING ? 'workout__cta--ghost' : ''}`}
        whileTap={{ scale: 0.96 }} transition={SPRING.tick} onClick={primary.on}>
        <Icon name={primary.icon} size={18} /> {primary.text}
      </motion.button>

      {status !== STATUS.IDLE && (
        <div className="workout__sub">
          {status === STATUS.RUNNING && <button className="workout__link" onClick={m.pause}>Pause</button>}
          <button className="workout__link workout__link--mute" onClick={m.reset}>Reset</button>
        </div>
      )}

      {status === STATUS.RUNNING && <div className="workout__next">{upNext(steps, index)}</div>}

      <SegmentProgress steps={steps} index={index} isRest={isRest}
        fraction={isRest ? restFraction(step, secondsRemaining) : (step ? 1 : 0)} />

      <ExerciseList exercises={exercises} activeExId={exIdOfStep(step)} status={status} />
    </div>
  );
}
