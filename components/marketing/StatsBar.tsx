const STATS = [
  { label: "Active creators", value: "12,000+" },
  { label: "Content pieces generated", value: "2M+" },
  { label: "Average time saved weekly", value: "15hrs" },
  { label: "Engagement increase", value: "+47%" },
];

export function StatsBar() {
  return (
    <section id="results" className="border-y border-surface-border bg-surface">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-6 py-14 sm:grid-cols-4">
        {STATS.map((stat) => (
          <div key={stat.label} className="text-center">
            <p className="font-mono text-3xl font-semibold text-text-primary">{stat.value}</p>
            <p className="text-sm text-text-secondary">{stat.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
