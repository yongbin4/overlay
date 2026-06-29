import { Icon } from '../primitives.jsx';

export function NoteBlock({ title, body, tone = 'neutral', icon = 'info', links = [], onCommand }) {
  if (!title && !body) return null;
  return (
    <div className={`note note--${tone}`}>
      <span className="note__icon"><Icon name={icon} size={16} /></span>
      <div className="note__text">
        {title && <div className="note__title">{title}</div>}
        {body && <div className="note__body">{body}</div>}
        {links.length > 0 && (
          <div className="note__links">
            {links.map((l, i) => (
              <button key={i} className="note__link" onClick={() => onCommand?.(l.command)}>{l.label}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
