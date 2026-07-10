const TESTIMONIALS = [
  { name: "Sarah Chen", handle: "@sarahchen", quote: "What used to take our team 20 hours a week now happens automatically, and it still sounds like us." },
  { name: "Marcus Johnson", handle: "@marcusjohnson", quote: "I was skeptical about AI content, but the persona model actually captured my voice." },
  { name: "Elena Rodriguez", handle: "@elenarodriguez", quote: "The auto-scheduling alone is worth it — no more guessing when to post." },
  { name: "Tyler Brooks", handle: "@tylerbrooks", quote: "Finally, an AI tool that doesn't make me sound like a robot." },
  { name: "Amanda Foster", handle: "@amandafoster", quote: "We went from posting three times a week to daily, without hiring anyone new." },
  { name: "David Park", handle: "@davidpark", quote: "The research engine caught a trending topic in my niche before anyone else." },
];

export function Testimonials() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-20">
      <div className="mb-10 text-center">
        <h2 className="text-2xl font-semibold text-text-primary">Creators are scaling faster</h2>
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {TESTIMONIALS.map((t) => (
          <div key={t.handle} className="flex flex-col gap-3 rounded-lg border border-surface-border bg-surface p-6">
            <p className="text-sm text-text-secondary">&ldquo;{t.quote}&rdquo;</p>
            <div>
              <p className="text-sm font-medium text-text-primary">{t.name}</p>
              <p className="text-xs text-text-secondary">{t.handle}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
