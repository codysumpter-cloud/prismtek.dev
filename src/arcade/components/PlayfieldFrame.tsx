export function PlayfieldFrame({
  title,
  subtitle,
  metrics,
  children,
  footer
}: {
  title: string;
  subtitle: string;
  metrics: Array<{ label: string; value: string | number }>;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="arcade-playfield-frame">
      <div className="arcade-playfield-header">
        <div>
          <div className="arcade-playfield-title">{title}</div>
          <div className="arcade-playfield-subtitle">{subtitle}</div>
        </div>
        <div className="arcade-playfield-metrics">
          {metrics.map((metric) => (
            <div className="arcade-playfield-metric" key={metric.label}>
              <span>{metric.label}</span> {metric.value}
            </div>
          ))}
        </div>
      </div>
      <div className="arcade-playfield-body">{children}</div>
      {footer ? <div className="arcade-playfield-footer">{footer}</div> : null}
    </div>
  );
}
