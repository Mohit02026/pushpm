type Series = { key: string; label: string; color: string };

export function LineChart({
  title,
  subtitle,
  data,
  xKey,
  series,
}: {
  title: string;
  subtitle: string;
  data: Record<string, number | string>[];
  xKey: string;
  series: Series[];
}) {
  const hasData = data.some((row) => series.some((s) => Number(row[s.key]) > 0));
  const width = 640;
  const height = 220;
  const padding = 24;

  const maxValue = Math.max(1, ...data.flatMap((row) => series.map((s) => Number(row[s.key]) || 0)));
  const stepX = data.length > 1 ? (width - padding * 2) / (data.length - 1) : 0;

  function pointsFor(seriesKey: string) {
    return data
      .map((row, i) => {
        const x = padding + i * stepX;
        const y = height - padding - ((Number(row[seriesKey]) || 0) / maxValue) * (height - padding * 2);
        return `${x},${y}`;
      })
      .join(" ");
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-surface-border bg-surface p-5">
      <div>
        <h3 className="font-semibold text-text-primary">{title}</h3>
        <p className="text-sm text-text-secondary">{subtitle}</p>
      </div>

      <div className="flex flex-wrap gap-3">
        {series.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5 text-xs text-text-secondary">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} aria-hidden />
            {s.label}
          </span>
        ))}
      </div>

      {hasData ? (
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label={title}>
          <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="var(--surface-border)" />
          {series.map((s) => (
            <polyline
              key={s.key}
              points={pointsFor(s.key)}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
            />
          ))}
        </svg>
      ) : (
        <p className="py-8 text-center text-sm text-text-secondary">No data yet</p>
      )}

      <div className="sr-only"><table>
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">{xKey}</th>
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
              <td>{row[xKey]}</td>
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
