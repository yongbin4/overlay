// Derive per-resource busy intervals from the timeline (the model never emits these, so the
// resource board can never disagree with the timeline). Also flags over-capacity overlaps.

import { ms } from './time.js';

export function deriveIntervals(timeline = [], resources = []) {
  const byResource = new Map(resources.map((r) => [r.id, []]));

  for (const t of timeline) {
    if (!t.resourceId || !byResource.has(t.resourceId)) continue;
    const start = ms(t.startAt);
    if (start === null) continue;
    byResource.get(t.resourceId).push({
      id: t.id,
      title: t.title,
      dishId: t.dishId,
      laneId: t.laneId,
      state: t.state,
      startMs: start,
      endMs: start + (t.durationMin || 0) * 60000,
    });
  }

  // Mark overlaps that exceed capacity (capacity-1 lane with two concurrent tasks = conflict).
  for (const [rid, list] of byResource) {
    const cap = resources.find((r) => r.id === rid)?.capacity ?? 1;
    list.sort((a, b) => a.startMs - b.startMs);
    for (let i = 0; i < list.length; i++) {
      let overlaps = 0;
      for (let j = 0; j < list.length; j++) {
        if (i === j) continue;
        if (list[j].startMs < list[i].endMs && list[j].endMs > list[i].startMs) overlaps++;
      }
      list[i].conflict = overlaps + 1 > cap;
    }
  }

  return byResource; // Map<resourceId, interval[]>
}
