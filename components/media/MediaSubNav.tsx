"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function MediaSubNav({ personaId }: { personaId: string }) {
  const pathname = usePathname();
  const tabs = [
    { label: "Gallery", href: `/dashboard/persona/${personaId}/media/gallery` },
    { label: "Generate", href: `/dashboard/persona/${personaId}/media/generate` },
    { label: "Social image", href: `/dashboard/persona/${personaId}/media/social` },
  ];

  return (
    <div className="flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          className={`flex h-10 items-center rounded-lg px-3 text-sm font-medium transition-colors duration-200 ${
            pathname === tab.href
              ? "bg-primary text-white"
              : "bg-surface text-text-secondary hover:text-text-primary"
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </div>
  );
}
