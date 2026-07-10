export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="rounded-full border border-surface-border bg-surface px-4 py-1 text-sm text-text-secondary">
        Phase 0 — scaffold
      </span>
      <h1 className="font-mono text-4xl font-semibold tracking-tight text-text-primary">
        Pushpromo Clone
      </h1>
      <p className="max-w-md text-text-secondary">
        Project shell is up. Marketing site, auth, and persona workspace land in later phases.
      </p>
    </main>
  );
}
