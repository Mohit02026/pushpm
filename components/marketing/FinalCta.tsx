import Link from "next/link";

export function FinalCta() {
  return (
    <section className="border-t border-surface-border bg-surface">
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 px-6 py-20 text-center">
        <h2 className="text-3xl font-semibold text-text-primary">Ready to get started?</h2>
        <p className="text-text-secondary">Join creators who&apos;ve stopped making content and started generating it.</p>
        <Link
          href="/register"
          className="flex h-12 items-center rounded-lg bg-primary px-6 text-sm font-medium text-white hover:bg-primary/90"
        >
          Create Your Account
        </Link>
        <p className="text-xs text-text-secondary">No credit card required. Cancel anytime.</p>
      </div>
    </section>
  );
}
