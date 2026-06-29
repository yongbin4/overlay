import { toneVar } from '../primitives.jsx';

const initials = (name = '?') =>
  name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

export function PeopleBlock({ label, people = [], loadUnit = 'tasks' }) {
  if (!people.length) return null;
  return (
    <div className="card">
      {label && <h2 className="card__title">{label}</h2>}
      <div className="people">
        {people.map((p) => (
          <div className={`person ${p.isSelf ? 'person--self' : ''}`} key={p.id}>
            <span className="person__avatar" style={{ borderColor: toneVar(p.tone) }}>{initials(p.name)}</span>
            <div className="person__info">
              <div className="person__name">{p.name}{p.isSelf ? ' (you)' : ''}</div>
              {p.role && <div className="person__role">{p.role}</div>}
            </div>
            {p.load != null && <span className="person__load tabnum">{p.load} {loadUnit}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
