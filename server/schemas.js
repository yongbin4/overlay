// Strict JSON schemas for each agent (generic generative-UI overlay).
//
// Cerebras strict json_schema rule (gpt-oss-*): EVERY object must set additionalProperties:false
// AND list EVERY property in `required`. Optionality = allowing "" / [] / 0 / null, not omitting
// keys. Gemma runs in json_object mode (schema not enforced) so the server coerce* layer repairs
// shape; these schemas exist for the strict-mode models and as documentation of the contract.

const str = { type: 'string' };
const num = { type: 'number' };
const bool = { type: 'boolean' };
const arr = (items) => ({ type: 'array', items });
const strArr = arr(str);
const enumStr = (values) => ({ type: 'string', enum: values });

// Object schema with additionalProperties:false and ALL keys required (strict-mode rule).
function obj(properties) {
  return { type: 'object', additionalProperties: false, required: Object.keys(properties), properties };
}
// Permissive object — used for block.data, a discriminated union strict mode can't express.
const anyObj = { type: 'object', additionalProperties: true };

// ---- A1 Interpreter: { situation, items, deadlines, tasks, resources } ----------------------

const situationObj = obj({
  title: str,
  domain: str, // FREE label the model picks: "travel", "study", "incident", "cooking"...
  summary: str,
  horizonAt: str, // the single dominant deadline, "" if none
  startedAt: str, // when the activity began, "" if unknown
});

const itemObj = obj({
  id: str,
  kind: str, // FREE string: "document", "bag", "ingredient", "chapter"...
  label: str,
  state: enumStr(['todo', 'active', 'done', 'blocked']),
  detail: str,
  tags: strArr,
});

const deadlineObj = obj({
  id: str,
  label: str,
  at: str, // ISO-8601 UTC
  tone: enumStr(['neutral', 'good', 'warn', 'bad']),
});

const taskObj = obj({
  id: str,
  title: str,
  startAt: str,
  durationMin: num,
  state: enumStr(['todo', 'active', 'done', 'blocked']),
  laneId: str, // a resource/person id, e.g. "you"
  dependsOn: strArr,
  itemId: str, // optional link to an item, "" if none
});

const resourceObj = obj({
  id: str,
  label: str,
  kind: str, // FREE string
  capacity: num,
});

export const interpreterSchema = obj({
  situation: situationObj,
  items: arr(itemObj),
  deadlines: arr(deadlineObj),
  tasks: arr(taskObj),
  resources: arr(resourceObj),
});

// ---- A2/A4 Composer: { risk, riskReason, blocks } ------------------------------------------

const blockObj = obj({
  id: str,
  type: enumStr([
    'hero',
    'countdown',
    'timeline',
    'checklist',
    'statgrid',
    'alert',
    'action',
    'progress',
    'resource',
    'people',
    'note',
    'workout',
  ]),
  emphasis: enumStr(['hero', 'normal', 'muted']),
  order: num,
  pinned: bool,
  expiresAt: str, // "" if none
  data: anyObj, // type-specific payload; enforced in code (coerceBlock), not schema
});

export const composerSchema = obj({
  risk: enumStr(['green', 'amber', 'red']),
  riskReason: str,
  blocks: arr(blockObj),
});

// ---- A3 Replanner: a minimal diff -----------------------------------------------------------

const situationPatch = { ...situationObj, required: [] };

const blockOpObj = obj({
  op: enumStr(['upsert', 'patch', 'remove', 'reorder']),
  id: str,
  block: anyObj, // full Block for upsert; {} otherwise
  data: anyObj, // shallow-merge for patch; {} otherwise
  emphasis: str, // "" = unchanged
  order: num,
});

export const replannerSchema = obj({
  feasible: bool,
  reason: str,
  affectedIds: strArr,
  situationPatch,
  blockOps: arr(blockOpObj),
});

// ---- A5 Monitor: nudge-only patch -----------------------------------------------------------

export const monitorSchema = obj({
  risk: str, // "" = unchanged
  riskReason: str, // "" = unchanged
  blockOps: arr(blockOpObj),
});
