import Link from "next/link";
import { UserPlus, LayoutDashboard, LayoutGrid } from "lucide-react";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { CreditCounter } from "@/components/billing/CreditCounter";

type SidebarPersona = { id: string; name: string };

export function Sidebar({
  personas,
  userName,
  userEmail,
  credits,
}: {
  personas: SidebarPersona[];
  userName: string;
  userEmail: string;
  credits: number;
}) {
  return (
    <aside className="flex w-64 shrink-0 flex-col gap-6 border-r border-surface-border bg-surface p-4">
      <div className="flex items-center justify-between">
        <Link href="/dashboard" className="text-lg font-semibold text-text-primary">
          Pushpromo Clone
        </Link>
      </div>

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
    </aside>
  );
}
