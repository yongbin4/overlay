// Time helpers. All plan times are ISO-8601 UTC strings; we render in the user's local zone.

export const ms = (iso) => {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : t;
};

// "7:45 PM"
export function fmtClock(iso) {
  const t = ms(iso);
  if (t === null) return '—';
  return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

// "10:32" status-bar clock
export function fmtStatusClock(date = new Date()) {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }).replace(/^0/, '');
}

// Countdown from now to a target: "01:42:18" or "-00:05:12" when past.
export function fmtCountdown(targetIso, nowMs = Date.now()) {
  const t = ms(targetIso);
  if (t === null) return '--:--:--';
  let diff = Math.round((t - nowMs) / 1000);
  const sign = diff < 0 ? '-' : '';
  diff = Math.abs(diff);
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const sec = diff % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return `${sign}${pad(h)}:${pad(m)}:${pad(sec)}`;
}

export function minutesBetween(aIso, bIso) {
  const a = ms(aIso);
  const b = ms(bIso);
  if (a === null || b === null) return 0;
  return Math.round((b - a) / 60000);
}

// Position (0..1) of a time within [startAt, endAt] window — for the Gantt time axis.
export function positionOnAxis(iso, windowObj) {
  const t = ms(iso);
  const s = ms(windowObj?.startAt);
  const e = ms(windowObj?.endAt);
  if (t === null || s === null || e === null || e <= s) return 0;
  return Math.min(1, Math.max(0, (t - s) / (e - s)));
}

export const pct = (x) => `${(x * 100).toFixed(2)}%`;
