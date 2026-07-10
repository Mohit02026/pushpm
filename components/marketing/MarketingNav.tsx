import Link from "next/link";

export function MarketingNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-surface-border bg-background/80 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="text-lg font-semibold text-text-primary">
          Pushpromo Clone
        </Link>
        <div className="hidden items-center gap-6 text-sm text-text-secondary sm:flex">
          <Link href="/pricing" className="hover:text-text-primary">
            Pricing
          </Link>
          <a href="#how-it-works" className="hover:text-text-primary">
            How It Works
          </a>
          <a href="#features" className="hover:text-text-primary">
            Features
          </a>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="flex h-10 items-center rounded-lg border border-surface-border px-4 text-sm font-medium text-text-primary hover:bg-surface"
          >
            Login
          </Link>
          <Link
            href="/register"
            className="flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary/90"
          >
            Get Started
          </Link>
        </div>
      </nav>
    </header>
  );
}
