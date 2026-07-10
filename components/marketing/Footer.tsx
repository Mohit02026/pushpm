import Link from "next/link";

export function Footer() {
  return (
    <footer className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-6 py-10 text-sm text-text-secondary">
      <p>© 2026 Pushpromo Clone. All rights reserved.</p>
      <div className="flex gap-4">
        <Link href="/privacy" className="hover:text-text-primary">
          Privacy
        </Link>
        <Link href="/terms" className="hover:text-text-primary">
          Terms
        </Link>
      </div>
    </footer>
  );
}
