export function StatCard({
  label,
  value,
  badge,
  detail,
}: {
  label: string;
  value: string | number;
  badge?: string;
  detail?: string;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-surface-border bg-surface p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-text-secondary">{label}</p>
        {badge && (
          <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs font-medium text-success">
            {badge}
          </span>
        )}
      </div>
      <p className="font-mono text-3xl font-semibold text-text-primary">{value}</p>
      {detail && <p className="text-sm text-text-secondary">{detail}</p>}
    </div>
  );
}
