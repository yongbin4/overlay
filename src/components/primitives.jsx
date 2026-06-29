// Small shared UI atoms.

export function Chip({ children, tone = 'neutral', pulse }) {
  return <span className={`chip chip--${tone} ${pulse ? 'chip--pulse' : ''}`}>{children}</span>;
}

export function RiskBadge({ level }) {
  // level can be risk (green/amber/red) or a label
  const map = { green: ['ON TRACK', 'green'], amber: ['TIGHT', 'amber'], red: ['AT RISK', 'red'] };
  const [text, tone] = map[level] || map.green;
  return <span className={`risk-badge risk-badge--${tone}`}>{text}</span>;
}

export function SevDot({ severity }) {
  const tone = severity === 'critical' ? 'red' : severity === 'warn' ? 'amber' : 'brand';
  return <span className="sev-dot" style={{ background: `var(--${tone})` }} />;
}

export function Spinner({ size = 16 }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-hidden />;
}

// tone → css var helper used across blocks
export const toneVar = (tone) =>
  ({ good: 'var(--green)', warn: 'var(--amber)', bad: 'var(--red)', neutral: 'var(--txt-1)' }[tone] || 'var(--txt-1)');

// Tiny inline glyphs (no icon dependency).
export function Icon({ name, size = 16 }) {
  const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };
  switch (name) {
    case 'send':
      return (<svg {...p}><path d="M4 12l16-8-6 16-3-7-7-1z" /></svg>);
    case 'mic':
      return (<svg {...p}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0014 0M12 18v3" /></svg>);
    case 'check':
      return (<svg {...p}><path d="M5 13l4 4L19 7" /></svg>);
    case 'clock':
      return (<svg {...p}><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></svg>);
    case 'bolt':
      return (<svg {...p}><path d="M13 3L4 14h7l-1 7 9-11h-7l1-7z" /></svg>);
    case 'plus':
      return (<svg {...p}><path d="M12 5v14M5 12h14" /></svg>);
    case 'refresh':
      return (<svg {...p}><path d="M21 12a9 9 0 11-3-6.7M21 4v5h-5" /></svg>);
    case 'info':
      return (<svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>);
    case 'camera':
      return (<svg {...p}><path d="M3 8h3l1.5-2h9L18 8h3v11H3z" /><circle cx="12" cy="13" r="3.5" /></svg>);
    default:
      return (<svg {...p}><circle cx="12" cy="12" r="8" /></svg>);
  }
}
