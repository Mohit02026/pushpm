import { Zap } from "lucide-react";
import { mockBillingEnabled } from "@/lib/mockBilling";
import { AddCreditsButton } from "./AddCreditsButton";

export function CreditCounter({ credits }: { credits: number }) {
  return (
    <div className="flex items-center gap-1 rounded-full bg-background px-3 py-1.5 text-sm text-text-primary">
      <Zap className="h-4 w-4 text-warning" aria-hidden />
      <span className="font-mono">{credits.toLocaleString()}</span>
      {mockBillingEnabled() && <AddCreditsButton />}
    </div>
  );
}
