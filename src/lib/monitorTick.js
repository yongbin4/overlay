// Client-side monitor: pure time arithmetic over the held panel. Runs every ~15s with ZERO
// network/tokens on the common path. Returns blockOps to apply locally + whether a NOVEL threshold
// crossed (which may justify one LLM escalation via /api/monitor).

import { ms } from './time.js';

const THRESHOLDS = [25, 10, 0]; // minutes-to-deadline that flip emphasis/severity

export function deterministicMonitorTick(panel, nowMs, alreadyFired = new Set()) {
  if (!panel) return { blockOps: [], nudge: null, crossing: null };
  const blockOps = [];
  let nudge = null;
  let crossing = null;

  for (const b of panel.blocks || []) {
    if (b.type !== 'countdown') continue;
    for (const t of b.data?.targets || []) {
      const at = ms(t.at);
      if (at === null) continue;
      const minsLeft = Math.round((at - nowMs) / 60000);
      for (const thr of THRESHOLDS) {
        const key = `${t.id}:${thr}`;
        if (minsLeft <= thr && !alreadyFired.has(key)) {
          alreadyFired.add(key);
          const tone = thr <= 0 ? 'bad' : thr <= 10 ? 'bad' : 'warn';
          // bump the countdown block emphasis + target tone locally
          blockOps.push({ op: 'patch', id: b.id, emphasis: thr <= 10 ? 'hero' : 'normal', data: bumpTargetTone(b.data, t.id, tone) });
          crossing = { blockId: b.id, targetId: t.id, label: t.label, minsLeft: Math.max(0, minsLeft), threshold: thr };
          nudge = {
            id: `nudge_${key}`,
            tone: thr <= 10 ? 'red' : 'amber',
            text: thr <= 0 ? `${t.label} is now` : `${Math.max(0, minsLeft)}m to ${t.label}`,
            command: `what should I do before ${t.label}`,
          };
        }
      }
    }
  }
  return { blockOps, nudge, crossing };
}

function bumpTargetTone(data, targetId, tone) {
  return {
    targets: (data.targets || []).map((t) => (t.id === targetId ? { ...t, tone } : t)),
  };
}

// Apply blockOps (from local tick or /api/monitor) to a panel — same semantics as the server.
export function applyBlockOps(blocks, ops) {
  let out = (blocks || []).map((b) => ({ ...b }));
  for (const op of ops || []) {
    if (!op || !op.op) continue;
    const id = op.id || op.block?.id;
    const idx = out.findIndex((b) => b.id === id);
    if (op.op === 'remove') {
      if (idx !== -1 && !out[idx].pinned) out.splice(idx, 1);
    } else if (op.op === 'upsert') {
      const full = op.block;
      if (!full) continue;
      if (idx === -1) out.push(full);
      else out[idx] = { ...out[idx], ...full };
    } else if (op.op === 'reorder') {
      if (idx !== -1 && typeof op.order === 'number') out[idx].order = op.order;
    } else {
      if (idx !== -1) {
        const { op: _o, id: _i, data, ...rest } = op;
        const clean = {};
        for (const [k, v] of Object.entries(rest)) if (v !== '' && v != null) clean[k] = v;
        out[idx] = { ...out[idx], ...clean, data: { ...out[idx].data, ...(data || {}) } };
      }
    }
  }
  return out;
}
