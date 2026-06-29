import { toneVar } from '../primitives.jsx';

export function StatGridBlock({ stats = [] }) {
  if (!stats.length) return null;
  const cols = Math.min(stats.length, 3);
  return (
    <div className="card">
      <div className="statgrid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {stats.slice(0, 6).map((s) => (
          <div className="stat" key={s.id}>
            <div className="stat__value tabnum" style={{ color: toneVar(s.tone) }}>{s.value}</div>
            <div className="stat__label">{s.label}</div>
            {s.delta && <div className="stat__delta">{s.delta}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
