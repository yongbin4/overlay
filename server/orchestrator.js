import { callAgent, hasArrays, hasKeys } from './agent.js';
import { interpreterSchema, composerSchema, replannerSchema, monitorSchema } from './schemas.js';
import {
  INTERPRETER_SYSTEM,
  interpreterUser,
  COMPOSER_SYSTEM,
  composerUser,
  REPLANNER_SYSTEM,
  replannerUser,
  MONITOR_SYSTEM,
  monitorUser,
} from './prompts.js';
import {
  interpreterFallback,
  composerFallback,
  replannerFallback,
  monitorFallback,
  deriveRisk,
} from './fallbacks.js';
import { deterministicChecks } from './deterministicChecks.js';

const BLOCK_BUDGET = 6; // hard cap the server enforces; client shows ~4 + "more"
const isoNow = () => new Date().toISOString();
let panelSeq = 0;
const panelId = () => `pnl_${(panelSeq++).toString(36)}_${Math.floor(Date.now() % 1e6).toString(36)}`;

// ---- agent configs --------------------------------------------------------------------------

const interpreterCfg = (text, now, image = null) => ({
  role: 'interpreter',
  system: INTERPRETER_SYSTEM,
  user: interpreterUser(text, now, !!image),
  schema: interpreterSchema,
  validate: (o) => o && o.situation && hasArrays('tasks')(o),
  fallback: () => interpreterFallback(text, now),
  image,
});

const composerCfg = (interpreted, findings, prevBlocks, changedIds, now) => ({
  role: 'composer',
  system: COMPOSER_SYSTEM,
  user: composerUser(interpreted, findings, prevBlocks, changedIds, now),
  schema: composerSchema,
  validate: hasArrays('blocks'),
  fallback: () => composerFallback(interpreted, findings),
});

const replannerCfg = (currentPanel, command, now) => ({
  role: 'replanner',
  system: REPLANNER_SYSTEM,
  user: replannerUser(currentPanel, command, now),
  schema: replannerSchema,
  validate: (o) => hasKeys('feasible')(o) && hasArrays('blockOps')(o),
  fallback: () => replannerFallback(),
});

const monitorCfg = (currentPanel, crossing, now) => ({
  role: 'monitor',
  system: MONITOR_SYSTEM,
  user: monitorUser(currentPanel, crossing, now),
  schema: monitorSchema,
  validate: hasArrays('blockOps'),
  fallback: monitorFallback,
});

// ---- public entrypoints ---------------------------------------------------------------------

export async function coldStart(text, now = isoNow(), image = null) {
  const interpreted = coerceInterpreted(await callAgent(interpreterCfg(text, now, image)));
  const findings = deterministicChecks(interpreted, now);
  const composed = await callAgent(composerCfg(interpreted, findings, null, [], now));
  return assemblePanel({ text: text || interpreted.situation?.summary || 'From photo', interpreted, composed, findings, now });
}

export async function replan(currentPanel, command, now = isoNow()) {
  const prevBlocks = (currentPanel.blocks || []).map((b) => ({ id: b.id, type: b.type, emphasis: b.emphasis, order: b.order }));
  const patch = await callAgent(replannerCfg(currentPanel, command, now));

  // Apply the replanner's blockOps to the previous blocks deterministically.
  let blocks = applyBlockOps(currentPanel.blocks || [], patch.blockOps || []);
  // Re-flatten any workout block so steps[] stays consistent with its exercises[] after a patch
  // (a patch may add/change exercises; the timer plays steps[], which must be regenerated).
  blocks = blocks.map((b) => (b.type === 'workout' ? { ...b, data: coerceWorkout(b.data) } : b));
  const changedIds = (patch.blockOps || []).map((op) => op.id || op.block?.id).filter(Boolean);

  // Workout blocks are owned by the deterministic patch path — the Composer must NOT regenerate
  // them (it works off the flattened panel and mangles sets/reps). Preserve them verbatim.
  const patchedWorkouts = blocks.filter((b) => b.type === 'workout');

  // Re-derive a lightweight slice from the patched panel so deterministic checks stay honest,
  // then re-compose so emphasis/risk reflect the change.
  const slice = panelToSlice({ ...currentPanel, blocks }, patch.situationPatch);
  const findings = deterministicChecks(slice, now);
  const composed = await callAgent(composerCfg(slice, findings, prevBlocks, changedIds, now));

  // Drop any workout block the composer tried to emit; splice the patched ones back in verbatim.
  composed.blocks = [...(composed.blocks || []).filter((b) => b.type !== 'workout'), ...patchedWorkouts];

  const interpreted = { situation: { ...sliceSituation(currentPanel), ...meaningful(patch.situationPatch || {}) } };
  return assemblePanel({ text: currentPanel.situation?.rawText || command, interpreted, composed, findings, now, changedIds, base: currentPanel });
}

// Monitor: nudge-only. Returns just { risk, riskReason, blockOps } — never a full panel.
export async function monitorEscalate(currentPanel, crossing, now = isoNow()) {
  const out = await callAgent(monitorCfg(currentPanel, crossing, now));
  return { risk: out.risk || '', riskReason: out.riskReason || '', blockOps: out.blockOps || [] };
}

// ---- assembly + coercion --------------------------------------------------------------------

function assemblePanel({ text, interpreted, composed, findings, now, changedIds = [], base = null }) {
  const s = interpreted.situation || {};
  const risk = ['green', 'amber', 'red'].includes(composed.risk) ? composed.risk : deriveRisk(findings.alerts);

  let blocks = (composed.blocks || []).map(coerceBlock).filter(Boolean);
  blocks = dedupeById(blocks);
  // A workout block IS the schedule — drop any timeline/checklist that would duplicate it.
  if (blocks.some((b) => b.type === 'workout')) {
    blocks = blocks.filter((b) => b.type !== 'timeline' && b.type !== 'checklist');
  }
  blocks.sort((a, b) => a.order - b.order);
  if (blocks.length > BLOCK_BUDGET) blocks = blocks.slice(0, BLOCK_BUDGET);
  if (!blocks.length) blocks = composerFallback(interpreted, findings).blocks.map(coerceBlock).filter(Boolean);

  return {
    meta: {
      title: s.title || base?.meta?.title || 'Overlay',
      domain: s.domain || base?.meta?.domain || 'general',
      status: 'live',
      panelId: base?.meta?.panelId || panelId(),
      revision: (base?.meta?.revision || 0) + 1,
      generatedAt: now,
    },
    situation: {
      summary: s.summary || base?.situation?.summary || '',
      rawText: base?.situation?.rawText || text || '',
      horizonAt: s.horizonAt || base?.situation?.horizonAt || null,
      startedAt: s.startedAt || base?.situation?.startedAt || null,
    },
    risk,
    riskReason: composed.riskReason || findings.alerts[0]?.title || '',
    blocks,
    changedIds,
  };
}

const pick = (o, ...keys) => {
  for (const k of keys) if (o && o[k] != null && o[k] !== '') return o[k];
  return undefined;
};
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 28) || 'x';
const arrOf = (x) => (Array.isArray(x) ? x : []);

// Normalize the interpreter's output field names (gemma uses label/at/name variants) so the
// composer + deterministic checks always see canonical fields.
function coerceInterpreted(o = {}) {
  const s = o.situation || {};
  return {
    situation: {
      title: pick(s, 'title', 'name') || 'Situation',
      domain: pick(s, 'domain', 'category', 'type') || 'general',
      summary: pick(s, 'summary', 'description') || '',
      horizonAt: pick(s, 'horizonAt', 'horizon_at', 'deadline', 'horizon') || '',
      startedAt: pick(s, 'startedAt', 'started_at', 'start') || '',
    },
    items: arrOf(o.items).map((it, i) => ({
      id: pick(it, 'id') || `i_${i}`,
      kind: pick(it, 'kind', 'type', 'category') || 'item',
      label: pick(it, 'label', 'name', 'title') || 'Item',
      state: ['todo', 'active', 'done', 'blocked'].includes(it.state) ? it.state : 'todo',
      detail: pick(it, 'detail', 'description') || '',
      tags: arrOf(it.tags),
    })),
    deadlines: arrOf(o.deadlines).map((d, i) => ({
      id: pick(d, 'id') || `dl_${i}`,
      label: pick(d, 'label', 'name', 'title') || 'Deadline',
      at: pick(d, 'at', 'time', 'startAt', 'dueAt', 'due') || '',
      tone: ['neutral', 'good', 'warn', 'bad'].includes(d.tone) ? d.tone : 'neutral',
    })),
    tasks: arrOf(o.tasks).map((t, i) => ({
      id: pick(t, 'id') || `t_${i}`,
      title: pick(t, 'title', 'label', 'name') || 'Step',
      startAt: pick(t, 'startAt', 'start_at', 'at', 'start', 'startTime') || '',
      durationMin: Number(pick(t, 'durationMin', 'duration_minutes', 'duration', 'minutes')) || 0,
      state: ['todo', 'active', 'done', 'blocked'].includes(t.state) ? t.state : 'todo',
      laneId: pick(t, 'laneId', 'lane_id', 'lane', 'assignee') || 'you',
      dependsOn: arrOf(t.dependsOn).length ? t.dependsOn : arrOf(t.depends_on),
      itemId: pick(t, 'itemId', 'item_id', 'item') || '',
    })),
    resources: arrOf(o.resources).map((r, i) => ({
      id: pick(r, 'id') || `res_${i}`,
      label: pick(r, 'label', 'name') || 'Resource',
      kind: pick(r, 'kind', 'type') || 'resource',
      capacity: Number(pick(r, 'capacity')) || 1,
    })),
  };
}

const TYPE_ALIAS = {
  warning: 'alert',
  warn: 'alert',
  list: 'checklist',
  todo: 'checklist',
  todos: 'checklist',
  tasks: 'checklist',
  hero_status: 'hero',
  status: 'hero',
  header: 'hero',
  timer: 'countdown',
  countdowns: 'countdown',
  schedule: 'timeline',
  steps: 'timeline',
  stats: 'statgrid',
  kpis: 'statgrid',
  metrics: 'statgrid',
  suggestion: 'action',
  suggestions: 'action',
  actions: 'action',
  fixes: 'action',
  resources: 'resource',
  capacity: 'resource',
  team: 'people',
  assignees: 'people',
  info: 'note',
  text: 'note',
  exercise: 'workout',
  exercises: 'workout',
  routine: 'workout',
  training: 'workout',
};
const VALID_TYPES = new Set(['hero', 'countdown', 'timeline', 'checklist', 'statgrid', 'alert', 'action', 'progress', 'resource', 'people', 'note', 'workout']);

// Coerce one block into canonical shape; drop blocks whose meaningful data is empty.
function coerceBlock(b = {}) {
  if (!b || typeof b !== 'object') return null;
  let type = String(pick(b, 'type') || '').toLowerCase();
  type = TYPE_ALIAS[type] || type;
  if (!VALID_TYPES.has(type)) return null;

  let data = b.data && typeof b.data === 'object' ? b.data : extractInlineData(b);
  if (type === 'workout') data = coerceWorkout(data); // flatten exercises → steps before the empty check
  if (isEmptyData(type, data)) return null;

  return {
    id: pick(b, 'id') || `b_${slug(type + '_' + (pick(data, 'headline', 'label', 'title') || ''))}`,
    type,
    emphasis: ['hero', 'normal', 'muted'].includes(b.emphasis) ? b.emphasis : 'normal',
    order: Number(pick(b, 'order')) || 0,
    pinned: Boolean(b.pinned),
    expiresAt: pick(b, 'expiresAt', 'expires_at') || '',
    data,
  };
}

// Some models put payload fields directly on the block instead of under data.
function extractInlineData(b) {
  const { id, type, emphasis, order, pinned, expiresAt, expires_at, ...rest } = b;
  return rest;
}

// A block with no meaningful content for its type → drop it.
function isEmptyData(type, d = {}) {
  const arrEmpty = (k) => !Array.isArray(d[k]) || d[k].length === 0;
  switch (type) {
    case 'hero':
      return !pick(d, 'headline', 'metric', 'context');
    case 'countdown':
      return arrEmpty('targets');
    case 'timeline':
      return arrEmpty('steps');
    case 'checklist':
      return arrEmpty('items');
    case 'statgrid':
      return arrEmpty('stats');
    case 'alert':
      return arrEmpty('alerts');
    case 'action':
      return arrEmpty('actions');
    case 'progress':
      return d.value == null && !pick(d, 'label', 'valueLabel');
    case 'resource':
      return arrEmpty('lanes') && arrEmpty('meters');
    case 'people':
      return arrEmpty('people');
    case 'note':
      return !pick(d, 'title', 'body');
    case 'workout':
      return arrEmpty('steps'); // coerceWorkout ran first; valid blocks have steps[]
    default:
      return true;
  }
}

const intOf = (v, dflt = 0) => {
  const n = Math.round(Number(String(v ?? '').replace(/[^\d.\-]/g, '')));
  return Number.isFinite(n) && n >= 0 ? n : dflt;
};

// Alias gemma's exercise field variants, then deterministically flatten to steps[].
function coerceWorkout(d = {}) {
  const exercises = arrOf(pick(d, 'exercises', 'items', 'tasks', 'moves', 'list'))
    .map((e, i) => {
      e = e && typeof e === 'object' ? e : { name: String(e) };
      const name = pick(e, 'name', 'exercise', 'label', 'title', 'move') || `Exercise ${i + 1}`;
      let reps = intOf(pick(e, 'reps', 'count', 'repetitions', 'rep'), 0);
      let sets = Math.max(1, intOf(pick(e, 'sets', 'rounds', 'setCount', 'numSets'), 1));
      // Disambiguate "A x B": sets are almost always ≤6 for strength work, reps higher. If the
      // model put the bigger number in sets (sets > 6 and ≥ reps), swap so reps is the bigger one.
      if (sets > 6 && sets >= reps && reps > 0) {
        [reps, sets] = [sets, reps];
      }
      return {
        id: pick(e, 'id') || `ex_${slug(name)}_${i}`,
        name,
        reps,
        sets,
        restBetweenSetsSec: intOf(pick(e, 'restBetweenSetsSec', 'setRestSec', 'breakBetweenSets', 'restBetweenSets', 'setRest', 'restSec'), 0),
        restAfterSec: intOf(pick(e, 'restAfterSec', 'exerciseRest', 'restAfter', 'breakBetweenExercises', 'restAfterExerciseSec'), 0),
      };
    })
    .filter((e) => e.name);
  return {
    label: pick(d, 'label', 'title') || 'Workout',
    startCommand: pick(d, 'startCommand') || '',
    completeCommand: pick(d, 'completeCommand') || '',
    exercises,
    steps: flattenWorkout(exercises),
  };
}

// Deterministic fan-out → steps[] with STABLE ids (pure fn of exId + setIndex).
function flattenWorkout(exercises = []) {
  const steps = [];
  exercises.forEach((ex, ei) => {
    for (let s = 1; s <= ex.sets; s++) {
      steps.push({ id: `st_${ex.id}_s${s}`, kind: 'work', title: `${ex.name} — set ${s}/${ex.sets}`, label: ex.name, reps: ex.reps, sets: ex.sets, setIndex: s, sec: 0, state: 'todo' });
      if (ex.restBetweenSetsSec > 0 && s < ex.sets)
        steps.push({ id: `st_${ex.id}_s${s}_rest`, kind: 'rest', title: `Rest ${ex.restBetweenSetsSec}s`, label: 'Rest', reps: 0, sets: 0, setIndex: 0, sec: ex.restBetweenSetsSec, state: 'todo' });
    }
    if (ex.restAfterSec > 0 && ei < exercises.length - 1)
      steps.push({ id: `st_${ex.id}_rest`, kind: 'rest', title: `Rest ${ex.restAfterSec}s`, label: 'Rest', reps: 0, sets: 0, setIndex: 0, sec: ex.restAfterSec, state: 'todo' });
  });
  return steps;
}

function dedupeById(blocks) {
  const seen = new Map();
  for (const b of blocks) {
    if (seen.has(b.id)) b.id = `${b.id}_${seen.size}`;
    seen.set(b.id, b);
  }
  return [...seen.values()];
}

// Drop op + empty sentinels so a patch doesn't wipe real values.
function meaningful(patch = {}) {
  const o = {};
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'op' || k === 'id') continue;
    if (v === '' || v == null || (Array.isArray(v) && v.length === 0)) continue;
    o[k] = v;
  }
  return o;
}

// Apply blockOps from the replanner to a block list (deterministic — owns id stability).
function applyBlockOps(blocks, ops) {
  let out = blocks.map((b) => ({ ...b }));
  for (const op of ops) {
    if (!op || !op.op) continue;
    const id = op.id || op.block?.id;
    const idx = out.findIndex((b) => b.id === id);
    if (op.op === 'remove') {
      if (idx !== -1 && !out[idx].pinned) out.splice(idx, 1);
    } else if (op.op === 'upsert') {
      const full = coerceBlock(op.block || {});
      if (!full) continue;
      if (idx === -1) out.push(full);
      else out[idx] = { ...out[idx], ...full };
    } else if (op.op === 'reorder') {
      if (idx !== -1 && typeof op.order === 'number') out[idx].order = op.order;
    } else {
      // patch: shallow-merge data + optional emphasis/order
      if (idx !== -1) {
        const m = meaningful(op);
        out[idx] = { ...out[idx], ...m, data: { ...out[idx].data, ...(op.data || {}) } };
      }
    }
  }
  return out;
}

// Apply a monitor/local patch to a panel and return a new panel (used server-side; client mirrors).
export function applyPatchToPanel(panel, { risk, riskReason, blockOps }, now = isoNow()) {
  const blocks = applyBlockOps(panel.blocks || [], blockOps || []).map(coerceBlock).filter(Boolean);
  const changedIds = (blockOps || []).map((op) => op.id || op.block?.id).filter(Boolean);
  return {
    ...panel,
    meta: { ...panel.meta, revision: (panel.meta?.revision || 0) + 1, generatedAt: now },
    risk: ['green', 'amber', 'red'].includes(risk) ? risk : panel.risk,
    riskReason: riskReason || panel.riskReason,
    blocks: blocks.sort((a, b) => a.order - b.order),
    changedIds,
  };
}

// ---- panel -> interpreter-slice (for replan deterministic checks) ----------------------------

function sliceSituation(panel) {
  return {
    title: panel.meta?.title || 'Overlay',
    domain: panel.meta?.domain || 'general',
    summary: panel.situation?.summary || '',
    horizonAt: panel.situation?.horizonAt || '',
    startedAt: panel.situation?.startedAt || '',
  };
}

// Reconstruct a lightweight {situation,tasks,deadlines,resources} from the rendered panel so the
// deterministic checker has something to chew on during replan.
function panelToSlice(panel, situationPatch = {}) {
  const situation = { ...sliceSituation(panel), ...meaningful(situationPatch) };
  const tasks = [];
  const deadlines = [];
  const resources = [];

  for (const b of panel.blocks || []) {
    const d = b.data || {};
    if (b.type === 'timeline') {
      for (const s of d.steps || []) tasks.push({ id: s.id, title: s.title, startAt: s.at, durationMin: s.durationMin || 0, state: s.state || 'todo', laneId: s.laneId || 'you', dependsOn: s.dependsOn || [] });
    }
    if (b.type === 'checklist') {
      for (const it of d.items || []) tasks.push({ id: it.id, title: it.label, startAt: '', durationMin: 0, state: it.state || 'todo', laneId: it.assignee || 'you', dependsOn: [] });
    }
    if (b.type === 'countdown') {
      for (const t of d.targets || []) deadlines.push({ id: t.id, label: t.label, at: t.at, tone: t.tone || 'neutral' });
    }
    if (b.type === 'resource' && d.mode === 'lanes') {
      for (const l of d.lanes || []) resources.push({ id: l.id, label: l.label, kind: l.kind || 'resource', capacity: 1 });
    }
  }
  if (situation.horizonAt && !deadlines.some((d) => d.at === situation.horizonAt)) {
    deadlines.push({ id: 'dl_horizon', label: 'Deadline', at: situation.horizonAt, tone: 'warn' });
  }
  return { situation, tasks, deadlines, resources, items: [] };
}
