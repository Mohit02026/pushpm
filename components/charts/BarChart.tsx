type Series = { key: string; label: string; color: string };

export function BarChart({
  title,
  subtitle,
  data,
  categoryKey,
  series,
}: {
  title: string;
  subtitle: string;
  data: Record<string, number | string>[];
  categoryKey: string;
  series: Series[];
}) {
  const hasData = data.length > 0 && data.some((row) => series.some((s) => Number(row[s.key]) > 0));
  const width = 640;
  const height = 220;
  const padding = 24;
  const maxValue = Math.max(1, ...data.flatMap((row) => series.map((s) => Number(row[s.key]) || 0)));

  const groupWidth = data.length > 0 ? (width - padding * 2) / data.length : 0;
  const barWidth = series.length > 0 ? (groupWidth * 0.6) / series.length : 0;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-surface-border bg-surface p-5">
      <div>
        <h3 className="font-semibold text-text-primary">{title}</h3>
        <p className="text-sm text-text-secondary">{subtitle}</p>
      </div>

      {series.length > 1 && (
        <div className="flex flex-wrap gap-3">
          {series.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5 text-xs text-text-secondary">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} aria-hidden />
              {s.label}
            </span>
          ))}
        </div>
      )}

      {hasData ? (
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label={title}>
          <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="var(--surface-border)" />
          {data.map((row, i) => {
            const groupX = padding + i * groupWidth + groupWidth * 0.2;
            return (
              <g key={i}>
                {series.map((s, si) => {
                  const value = Number(row[s.key]) || 0;
                  const barHeight = (value / maxValue) * (height - padding * 2);
                  const x = groupX + si * barWidth;
                  const y = height - padding - barHeight;
                  return <rect key={s.key} x={x} y={y} width={barWidth * 0.8} height={barHeight} fill={s.color} rx={2} />;
                })}
                <text
                  x={groupX + (barWidth * series.length) / 2}
                  y={height - padding + 14}
                  textAnchor="middle"
                  fontSize={10}
                  fill="var(--text-secondary)"
                >
                  {String(row[categoryKey]).slice(0, 10)}
                </text>
              </g>
            );
          })}
        </svg>
      ) : (
        <p className="py-8 text-center text-sm text-text-secondary">No data yet</p>
      )}

      <div className="sr-only"><table>
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">{categoryKey}</th>
            {series.map((s) => (
              <th key={s.key} scope="col">
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i}>
              <td>{row[categoryKey]}</td>
              {series.map((s) => (
                <td key={s.key}>{row[s.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table></div>
    </div>
  );
}
