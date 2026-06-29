// Big headline truth for the panel. Usually order 0.
export function HeroBlock({ headline, metric, metricSub, context }) {
  return (
    <div className="hero">
      <div className="hero__text">
        <div className="hero__headline">{headline || 'Overlay'}</div>
        {context && <div className="hero__context">{context}</div>}
      </div>
      {metric && (
        <div className="hero__metric">
          <div className="hero__metric-value tabnum">{metric}</div>
          {metricSub && <div className="hero__metric-sub">{metricSub}</div>}
        </div>
      )}
    </div>
  );
}
