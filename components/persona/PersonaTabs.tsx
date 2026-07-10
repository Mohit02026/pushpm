"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Tab = { label: string; href: string };

export function PersonaTabs({ personaId, tabs }: { personaId: string; tabs: Tab[] }) {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 border-b border-surface-border" aria-label="Persona sections">
      {tabs.map((tab) => {
        const href = `/dashboard/persona/${personaId}${tab.href}`;
        const isActive = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={tab.href}
            href={href}
            className={`flex h-11 items-center border-b-2 px-4 text-sm font-medium transition-colors duration-200 ${
              isActive
                ? "border-primary text-text-primary"
                : "border-transparent text-text-secondary hover:text-text-primary"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
