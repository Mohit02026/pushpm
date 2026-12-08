import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

type SettingsSectionProps = {
  title: string;
  description: string;
  defaultOpen?: boolean;
  children: ReactNode;
};

export function SettingsSection({ title, description, defaultOpen = true, children }: SettingsSectionProps) {
  return (
    <details open={defaultOpen} className="group rounded-lg border border-surface-border bg-surface">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 p-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:px-5">
        <span className="flex min-w-0 flex-col">
          <span className="text-lg font-semibold text-text-primary">{title}</span>
          <span className="text-sm text-text-secondary">{description}</span>
        </span>
        <ChevronDown
          className="h-5 w-5 shrink-0 text-text-secondary transition-transform duration-200 group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="flex flex-col gap-4 border-t border-surface-border p-4 sm:p-5">{children}</div>
    </details>
  );
}
