"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

type Tab = { label: string; href: string };

// With a dozen tabs the row cannot fit on a phone, so it scrolls sideways and keeps the active tab in view.
export function PersonaTabs({ personaId, tabs }: { personaId: string; tabs: Tab[] }) {
  const pathname = usePathname();
  const activeRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);

  return (
    <nav
      className="-mx-4 flex gap-1 overflow-x-auto border-b border-surface-border px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
      aria-label="Persona sections"
    >
      {tabs.map((tab) => {
        const href = `/dashboard/persona/${personaId}${tab.href}`;
        const isActive = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={tab.href}
            href={href}
            ref={isActive ? activeRef : undefined}
            aria-current={isActive ? "page" : undefined}
            className={`flex h-11 shrink-0 items-center whitespace-nowrap border-b-2 px-3 text-sm font-medium transition-colors duration-200 sm:px-4 ${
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
