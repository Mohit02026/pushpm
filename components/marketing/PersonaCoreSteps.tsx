const STEPS = [
  {
    title: "Upload Your Data",
    detail: "Point us to your website, docs, or brand guidelines. We ingest it securely.",
  },
  {
    title: "Define Your Voice",
    detail: "The AI analyzes tone, language, and style to build a unique voice model.",
  },
  {
    title: "Build Your Context",
    detail: "The AI learns your products, services, and market context for relevant content.",
  },
];

export function PersonaCoreSteps() {
  return (
    <section id="how-it-works" className="border-y border-surface-border bg-surface">
      <div className="mx-auto max-w-6xl px-6 py-20">
        <div className="mb-10 text-center">
          <h2 className="text-2xl font-semibold text-text-primary">The Persona Core</h2>
          <p className="text-text-secondary">Three steps to a generative model of your brand.</p>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <div key={step.title} className="rounded-lg border border-surface-border bg-background p-6">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 font-mono text-sm text-primary">
                {i + 1}
              </span>
              <p className="mt-4 font-semibold text-text-primary">{step.title}</p>
              <p className="text-sm text-text-secondary">{step.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
