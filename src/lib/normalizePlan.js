// Coerce a raw API response into a guaranteed-complete Panel so components never see undefined.
// Mirrors the server's coerce layer; the client is the last line of defense against a bad shape.

const RISK = new Set(['green', 'amber', 'red']);
const EMPH = new Set(['hero', 'normal', 'muted']);
const BLOCK_TYPES = new Set([
  'hero', 'countdown', 'timeline', 'checklist', 'statgrid', 'alert', 'action', 'progress', 'resource', 'people', 'note', 'workout',
]);

let autoId = 0;
const aid = (p) => `${p}_auto_${autoId++}`;
const arrOf = (x) => (Array.isArray(x) ? x : []);
const s = (x, d = '') => (typeof x === 'string' ? x : d);
const n = (x, d = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : d);

export function normalizePanel(raw) {
  const p = raw && typeof raw === 'object' ? raw : {};
  const meta = p.meta || {};
  const situation = p.situation || {};

  return {
    meta: {
      title: s(meta.title, 'Overlay'),
      domain: s(meta.domain, 'general'),
      status: ['live', 'replanning', 'stale'].includes(meta.status) ? meta.status : 'live',
      panelId: s(meta.panelId, aid('pnl')),
      revision: n(meta.revision, 1),
      generatedAt: s(meta.generatedAt),
    },
    situation: {
      summary: s(situation.summary),
      rawText: s(situation.rawText),
      horizonAt: typeof situation.horizonAt === 'string' ? situation.horizonAt : null,
      startedAt: typeof situation.startedAt === 'string' ? situation.startedAt : null,
    },
    risk: RISK.has(p.risk) ? p.risk : 'green',
    riskReason: s(p.riskReason),
    blocks: arrOf(p.blocks).map(normalizeBlock).filter(Boolean),
    changedIds: arrOf(p.changedIds).filter((x) => typeof x === 'string'),
  };
}

function normalizeBlock(b) {
  if (!b || typeof b !== 'object' || !BLOCK_TYPES.has(b.type)) return null;
  return {
    id: s(b.id, aid('b')),
    type: b.type,
    emphasis: EMPH.has(b.emphasis) ? b.emphasis : 'normal',
    order: n(b.order, 0),
    pinned: Boolean(b.pinned),
    expiresAt: s(b.expiresAt),
    data: b.data && typeof b.data === 'object' ? b.data : {},
  };
}

// Backward-compat alias so older imports keep working.
export const normalizePlan = normalizePanel;
