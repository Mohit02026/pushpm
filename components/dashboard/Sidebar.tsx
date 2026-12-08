import Link from "next/link";
import { UserPlus, LayoutDashboard, LayoutGrid } from "lucide-react";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { CreditCounter } from "@/components/billing/CreditCounter";

type SidebarPersona = { id: string; name: string };

export type SidebarProps = {
  personas: SidebarPersona[];
  userName: string;
  userEmail: string;
  credits: number;
};

export function Sidebar(props: SidebarProps) {
  return (
    <aside className="hidden w-64 shrink-0 self-start border-r border-surface-border bg-surface lg:sticky lg:top-0 lg:flex lg:h-dvh lg:overflow-y-auto">
      <SidebarContent {...props} />
    </aside>
  );
}

// Shared by the fixed desktop sidebar and the phone drawer.
export function SidebarContent({ personas, userName, userEmail, credits, compact = false }: SidebarProps & { compact?: boolean }) {
  return (
    <div className={`flex w-full flex-1 flex-col p-4 ${compact ? "gap-4 pt-0" : "gap-6"}`}>
      {!compact && (
        <div className="flex items-center justify-between">
          <Link href="/dashboard" className="flex h-11 items-center text-lg font-semibold text-text-primary">
            Pushpromo
          </Link>
        </div>
      )}

      <CreditCounter credits={credits} />

      <Link
        href="/dashboard/persona/new"
        className="flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white transition-colors duration-200 hover:bg-primary/90"
      >
        <UserPlus className="h-4 w-4" aria-hidden />
        Create Persona
      </Link>

      <nav className="flex flex-col gap-1">
        <p className="px-2 text-xs font-medium uppercase tracking-wide text-text-secondary">
          Platform
        </p>
        <Link
          href="/dashboard"
          className="flex h-10 items-center gap-2 rounded-lg px-2 text-sm text-text-primary hover:bg-surface-border"
        >
          <LayoutDashboard className="h-4 w-4" aria-hidden />
          Dashboard
        </Link>
        <Link
          href="/dashboard/persona"
          className="flex h-10 items-center gap-2 rounded-lg px-2 text-sm text-text-primary hover:bg-surface-border"
        >
          <LayoutGrid className="h-4 w-4" aria-hidden />
          All Personas
        </Link>
      </nav>

      {personas.length > 0 && (
        <nav className="flex flex-col gap-1">
          <p className="px-2 text-xs font-medium uppercase tracking-wide text-text-secondary">
            Your Personas
          </p>
          {personas.map((persona) => (
            <Link
              key={persona.id}
              href={`/dashboard/persona/${persona.id}`}
              className="flex h-10 items-center gap-2 rounded-lg px-2 text-sm text-text-primary hover:bg-surface-border"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded bg-primary/20 text-xs font-medium">
                {persona.name.slice(0, 2).toUpperCase()}
              </span>
              <span className="truncate">{persona.name}</span>
            </Link>
          ))}
        </nav>
      )}

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-surface-border pt-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-text-primary">{userName}</p>
          <p className="truncate text-xs text-text-secondary">{userEmail}</p>
        </div>
        <LogoutButton />
      </div>
    </div>
  );
}
