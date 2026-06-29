// Compute which block (and nested item) ids changed between two panels, to drive the flash pulse.
// The reflow itself is driven by framer's layoutId — this only decides what to highlight.

function indexById(list = []) {
  const m = new Map();
  for (const x of list) m.set(x.id, x);
  return m;
}

export function diffPlans(prev, next) {
  if (!prev) return new Set((next?.changedIds) || []);
  const ids = [...((next.changedIds) || [])];
  const prevBlocks = indexById(prev.blocks);
  for (const b of next.blocks || []) {
    const before = prevBlocks.get(b.id);
    if (!before || JSON.stringify(before) !== JSON.stringify(b)) ids.push(b.id);
  }
  return new Set(ids);
}

export const diffPanels = diffPlans;
