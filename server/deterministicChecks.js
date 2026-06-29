// Generic, domain-agnostic constraint checks in plain code. These guarantee the headline issues
// always surface (regardless of model variance) and double as the monitor's deterministic tier.
// Operates on the Interpreter's slice: { situation, items, deadlines, tasks, resources }.

const ms = (iso) => {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : t;
};
const overlaps = (a, b) => a.s < b.e && b.s < a.e;
const fmtClock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export function deterministicChecks(slice, nowIso) {
  const now = ms(nowIso) ?? Date.now();
  const deadlines = slice.deadlines || [];
  const tasks = slice.tasks || [];
  const resources = slice.resources || [];

  const alerts = [];
  const actions = [];
  const add = (alert, action) => {
    if (action) {
      alert.fixIds = [action.id];
      action.resolvesAlert = alert.id;
      actions.push(action);
    }
    alerts.push(alert);
  };

  // 1. Deadlines overdue / due soon.
  for (const d of deadlines) {
    const at = ms(d.at);
    if (at === null) continue;
    const minsLeft = Math.round((at - now) / 60000);
    if (minsLeft < 0) {
      add(
        { id: `a_overdue_${d.id}`, severity: 'critical', title: `${d.label} passed`, body: `${d.label} was due at ${fmtClock(at)} — ${-minsLeft} min ago.`, fixIds: [] },
        { id: `x_overdue_${d.id}`, label: `Reschedule ${d.label}`, detail: '', impact: '', tone: 'bad', command: `push ${d.label} later`, resolvesAlert: '' }
      );
    } else if (minsLeft <= 10) {
      add(
        { id: `a_soon_${d.id}`, severity: 'critical', title: `${d.label} in ${minsLeft}m`, body: `${d.label} is at ${fmtClock(at)} — ${minsLeft} min away.`, fixIds: [] },
        { id: `x_soon_${d.id}`, label: `Focus on ${d.label}`, detail: '', impact: '', tone: 'bad', command: `what must I do before ${d.label}`, resolvesAlert: '' }
      );
    } else if (minsLeft <= 25) {
      alerts.push({ id: `a_near_${d.id}`, severity: 'warn', title: `${d.label} in ${minsLeft}m`, body: `${d.label} at ${fmtClock(at)}.`, fixIds: [] });
    }
  }

  // 2. Tasks projected to end after a relevant deadline.
  const horizon = ms(slice.situation?.horizonAt);
  for (const t of tasks) {
    const start = ms(t.startAt);
    if (start === null) continue;
    const end = start + (t.durationMin || 0) * 60000;
    const deadlineTimes = deadlines.map((d) => ms(d.at)).filter((x) => x !== null);
    const deadline = horizon ?? (deadlineTimes.length ? Math.max(...deadlineTimes) : null);
    if (deadline && end > deadline + 60000) {
      const lateMin = Math.round((end - deadline) / 60000);
      add(
        { id: `a_late_${t.id}`, severity: lateMin > 20 ? 'critical' : 'warn', title: `${t.title} runs late`, body: `${t.title} finishes ~${lateMin} min after the deadline.`, fixIds: [] },
        { id: `x_late_${t.id}`, label: `Start ${t.title} earlier`, detail: '', impact: '', tone: 'warn', command: `start ${t.title} earlier`, resolvesAlert: '' }
      );
    }
  }

  // 3. Blocked tasks with unmet dependencies.
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  for (const t of tasks) {
    if (t.state !== 'blocked') continue;
    const unmet = (t.dependsOn || []).filter((id) => taskById.get(id)?.state !== 'done');
    if (unmet.length) {
      alerts.push({ id: `a_block_${t.id}`, severity: 'warn', title: `${t.title} is blocked`, body: `Waiting on ${unmet.length} earlier step${unmet.length > 1 ? 's' : ''}.`, fixIds: [] });
    }
  }

  // 4. Shared (capacity-1) resource overlap.
  const byRes = new Map();
  for (const t of tasks) {
    const start = ms(t.startAt);
    if (start === null || !t.laneId) continue;
    if (!byRes.has(t.laneId)) byRes.set(t.laneId, []);
    byRes.get(t.laneId).push({ id: t.id, title: t.title, s: start, e: start + (t.durationMin || 0) * 60000 });
  }
  for (const [rid, list] of byRes) {
    const cap = resources.find((r) => r.id === rid)?.capacity ?? 1;
    if (cap > 1) continue;
    list.sort((a, b) => a.s - b.s);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (!overlaps(list[i], list[j])) continue;
        const label = resources.find((r) => r.id === rid)?.label || rid;
        add(
          { id: `a_clash_${rid}_${j}`, severity: 'warn', title: `${label} double-booked`, body: `"${list[i].title}" and "${list[j].title}" overlap on ${label}.`, fixIds: [] },
          { id: `x_clash_${rid}_${j}`, label: `Reschedule "${list[j].title}"`, detail: '', impact: '', tone: 'warn', command: `move "${list[j].title}" so it does not clash`, resolvesAlert: '' }
        );
      }
    }
  }

  return { alerts, actions };
}
