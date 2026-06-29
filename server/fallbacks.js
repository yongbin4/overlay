// Deterministic per-role fallbacks. Guarantee the demo never breaks: if a model call fails,
// returns garbage, or there is no API key, the orchestrator still produces a coherent panel.

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 28) || 'x';

// "<name> <reps> reps x <sets> sets" — tolerant of "10x5", "x"/"by"/"×"/"*".
const WORKOUT_RE = /([a-z][a-z \-]*?)\s+(\d+)\s*reps?\s*(?:x|by|×|\*)\s*(\d+)\s*sets?/gi;
function parseRests(text) {
  const setRest = /(\d+)\s*(min|sec|s|m)\b[^.]*between\s+sets/i.exec(text);
  const exRest = /(\d+)\s*(min|sec|s|m)\b[^.]*between\s+exercises/i.exec(text);
  const toSec = (m) => (m ? Number(m[1]) * (/m/i.test(m[2]) ? 60 : 1) : 0);
  return { setRestSec: toSec(setRest), exRestSec: toSec(exRest) };
}
export function parseWorkout(text = '') {
  const { setRestSec, exRestSec } = parseRests(text);
  const exercises = [];
  let m;
  let i = 0;
  WORKOUT_RE.lastIndex = 0;
  while ((m = WORKOUT_RE.exec(text))) {
    const name = m[1].trim().replace(/^(do|then|and)\s+/i, '');
    exercises.push({ id: `ex_${slug(name)}_${i++}`, name, reps: Number(m[2]), sets: Number(m[3]), restBetweenSetsSec: setRestSec, restAfterSec: exRestSec });
  }
  return exercises;
}

// A minimal generic situation parsed from the text: pull a rough deadline if one is mentioned,
// make 2-3 plausible tasks. This is a safety net, not the star.
export function interpreterFallback(text = '', now = new Date().toISOString()) {
  const base = Date.parse(now) || Date.now();
  const iso = (min) => new Date(base + min * 60000).toISOString();

  // crude "in N min/hour(s)" / "at H[:MM]" parse for a single horizon
  let horizonMin = 60;
  const inMatch = /in\s+(\d+)\s*(min|minute|hour|hr|h)\b/i.exec(text);
  if (inMatch) horizonMin = /h/i.test(inMatch[2]) ? Number(inMatch[1]) * 60 : Number(inMatch[1]);

  const firstWords = text.trim().split(/\s+/).slice(0, 5).join(' ') || 'Your situation';

  return {
    situation: {
      title: firstWords.length > 32 ? firstWords.slice(0, 32) + '…' : firstWords || 'Situation',
      domain: 'general',
      summary: text.slice(0, 120) || 'Tracking your situation.',
      horizonAt: iso(horizonMin),
      startedAt: '',
    },
    items: [],
    deadlines: [{ id: 'dl_main', label: 'Deadline', at: iso(horizonMin), tone: 'warn' }],
    tasks: [
      { id: 't_1', title: 'First step', startAt: iso(1), durationMin: Math.max(5, Math.round(horizonMin / 3)), state: 'todo', laneId: 'you', dependsOn: [], itemId: '' },
      { id: 't_2', title: 'Next step', startAt: iso(Math.round(horizonMin / 2)), durationMin: Math.max(5, Math.round(horizonMin / 3)), state: 'todo', laneId: 'you', dependsOn: ['t_1'], itemId: '' },
    ],
    resources: [],
  };
}

// Compose a minimal but real panel from interpreter facts + detected issues.
export function composerFallback(interpreted = {}, findings = {}) {
  const s = interpreted.situation || {};
  const tasks = interpreted.tasks || [];
  const alerts = findings.alerts || [];
  const actions = findings.actions || [];
  const blocks = [
    {
      id: 'b_hero',
      type: 'hero',
      emphasis: 'hero',
      order: 0,
      pinned: false,
      expiresAt: '',
      data: { headline: s.title || 'Situation', metric: '', metricSub: '', context: s.summary || '' },
    },
  ];
  if (s.horizonAt) {
    blocks.push({
      id: 'b_count',
      type: 'countdown',
      emphasis: 'normal',
      order: 1,
      pinned: false,
      expiresAt: '',
      data: { targets: [{ id: 'c_main', label: 'Deadline', at: s.horizonAt, tone: 'warn' }], projected: { at: null, slipLabel: '' } },
    });
  }
  // Prefer a workout block if the text parses as an exercise routine (steps[] filled by coerceWorkout at assemble time).
  const exercises = parseWorkout(`${s.summary || ''} ${s.title || ''}`);
  if (exercises.length) {
    blocks.push({ id: 'b_workout', type: 'workout', emphasis: 'hero', order: 1, pinned: false, expiresAt: '', data: { label: 'Workout', exercises } });
  } else if (tasks.length) {
    blocks.push({
      id: 'b_steps',
      type: 'checklist',
      emphasis: 'normal',
      order: 2,
      pinned: false,
      expiresAt: '',
      data: {
        label: 'Steps',
        toggleCommand: 'mark {id} done',
        progressHint: `0 of ${tasks.length}`,
        items: tasks.map((t) => ({ id: t.id, label: t.title, state: t.state || 'todo', tone: 'neutral', assignee: 'you' })),
      },
    });
  }
  if (alerts.length) {
    blocks.push({ id: 'b_alert', type: 'alert', emphasis: 'normal', order: 3, pinned: false, expiresAt: '', data: { alerts } });
  }
  if (actions.length) {
    blocks.push({ id: 'b_action', type: 'action', emphasis: 'muted', order: 4, pinned: false, expiresAt: '', data: { actions } });
  }
  return { risk: deriveRisk(alerts), riskReason: alerts[0]?.title || '', blocks };
}

export function replannerFallback(reason = 'Could not parse the change — keeping the last panel.') {
  return { feasible: false, reason, affectedIds: [], situationPatch: {}, blockOps: [] };
}

export function monitorFallback() {
  return { risk: '', riskReason: '', blockOps: [] };
}

export function deriveRisk(alerts = []) {
  if (alerts.some((a) => a?.severity === 'critical')) return 'red';
  if (alerts.some((a) => a?.severity === 'warn')) return 'amber';
  return 'green';
}
