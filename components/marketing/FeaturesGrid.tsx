import { CalendarClock, ImageIcon, MessageCircle, Repeat, Newspaper, FileText } from "lucide-react";

const FEATURES = [
  { icon: CalendarClock, title: "Auto-Publishing", detail: "Drag-and-drop calendar with AI-optimized posting times across platforms." },
  { icon: ImageIcon, title: "Generative Visuals", detail: "Turns product photos into lifestyle imagery — no photoshoot required." },
  { icon: MessageCircle, title: "Automated Engagement", detail: "Scans trending conversations in your niche to surface reply opportunities." },
  { icon: Repeat, title: "Smart Adaptation", detail: "Repurposes long-form content into threads, carousels, and newsletters." },
  { icon: Newspaper, title: "Research Engine", detail: "24/7 monitoring of industry news and competitors for timely content." },
  { icon: FileText, title: "AI Text & Scripts", detail: "Hook-driven scripts for short-form video with scene directions and captions." },
];

export function FeaturesGrid() {
  return (
    <section id="features" className="mx-auto max-w-6xl px-6 py-20">
      <div className="mb-10 text-center">
        <h2 className="text-2xl font-semibold text-text-primary">Powerful generative modules</h2>
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((feature) => (
          <div key={feature.title} className="rounded-lg border border-surface-border bg-surface p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <feature.icon className="h-5 w-5" aria-hidden />
            </span>
            <p className="mt-4 font-semibold text-text-primary">{feature.title}</p>
            <p className="text-sm text-text-secondary">{feature.detail}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
