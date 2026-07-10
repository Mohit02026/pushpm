import { X, Check } from "lucide-react";

const PROBLEMS = [
  { title: "Manual Video Scripting", detail: "Hours drafting scripts that might not even perform." },
  { title: "Inconsistent Posting", detail: "Algorithm penalties for gaps in your publishing schedule." },
  { title: "Generic AI Copy", detail: "Robotic text that quietly damages brand authenticity." },
];

const SOLUTIONS = [
  { title: "AI-Powered Scripts", detail: "High-performing scripts drafted in seconds, not hours." },
  { title: "Automated Scheduling", detail: "Smart, consistent scheduling that fills the gaps for you." },
  { title: "Authentic Voice Cloning", detail: "Sounds like you, not a robot reading a script." },
];

export function ProblemSolution() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-20">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
        <div>
          <h2 className="mb-6 text-2xl font-semibold text-text-primary">The daily grind is over</h2>
          <div className="flex flex-col gap-4">
            {PROBLEMS.map((item) => (
              <div key={item.title} className="flex gap-3">
                <X className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden />
                <div>
                  <p className="font-medium text-text-primary">{item.title}</p>
                  <p className="text-sm text-text-secondary">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="mb-6 text-2xl font-semibold text-text-primary">The Pushpromo Clone way</h2>
          <div className="flex flex-col gap-4">
            {SOLUTIONS.map((item) => (
              <div key={item.title} className="flex gap-3">
                <Check className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden />
                <div>
                  <p className="font-medium text-text-primary">{item.title}</p>
                  <p className="text-sm text-text-secondary">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
