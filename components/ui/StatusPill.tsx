const COLORS: Record<string, string> = {
  pending: "bg-warning/15 text-warning",
  published: "bg-success/15 text-success",
  active: "bg-success/15 text-success",
};

export function StatusPill({ status }: { status: string }) {
  const color = COLORS[status] ?? "bg-surface-border text-text-secondary";

  return (
    <span className={`flex w-fit items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium capitalize ${color}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {status}
    </span>
  );
}
