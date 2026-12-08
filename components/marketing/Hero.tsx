import Link from "next/link";

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-surface-border">
      <div className="hero-gradient pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative mx-auto flex max-w-6xl flex-col gap-6 px-6 py-24">
        <span className="flex w-fit items-center gap-2 rounded-full border border-surface-border bg-surface px-4 py-1.5 text-sm text-text-secondary">
          <span className="h-2 w-2 rounded-full bg-success" aria-hidden />
          AI content generation for your brand
        </span>
        <h1 className="max-w-2xl text-4xl font-semibold leading-tight text-text-primary sm:text-6xl">
          Stop <span className="font-normal">writing</span> content.
          <br />
          Start{" "}
          <span className="font-mono bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
            generating
          </span>{" "}
          momentum.
        </h1>
        <p className="max-w-xl text-lg text-text-secondary">
          Most marketing time goes into producing content, not strategy. We automate the
          production by building a generative model of your brand&apos;s voice, tone, and context.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/register"
            className="flex h-12 items-center rounded-lg bg-primary px-6 text-sm font-medium text-white hover:bg-primary/90"
          >
            Build Your Persona
          </Link>
          <a
            href="#demo"
            className="flex h-12 items-center rounded-lg border border-surface-border px-6 text-sm font-medium text-text-primary hover:bg-surface"
          >
            Try the Demo
          </a>
        </div>
      </div>
    </section>
  );
}
