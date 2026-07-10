"use client";

import { useState } from "react";
import { Image as ImageIcon, MessageCircle, Briefcase, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ConnectAccountModal } from "@/components/social-connections/ConnectAccountModal";

const ICONS: Record<string, typeof ImageIcon> = {
  instagram: ImageIcon,
  twitter: MessageCircle,
  linkedin: Briefcase,
  facebook: Users,
};

const LABELS: Record<string, string> = {
  instagram: "Instagram",
  twitter: "Twitter / X",
  linkedin: "LinkedIn",
  facebook: "Facebook",
};

export function ConnectionCard({
  personaId,
  platform,
  connected,
  fakeHandle,
}: {
  personaId: string;
  platform: string;
  connected: boolean;
  fakeHandle: string | null;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const Icon = ICONS[platform] ?? ImageIcon;

  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-surface-border bg-surface p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <div className="flex items-center gap-2">
            <p className="font-semibold text-text-primary">{LABELS[platform]}</p>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                connected ? "bg-success/15 text-success" : "bg-surface-border text-text-secondary"
              }`}
            >
              {connected ? "Connected" : "Not Connected"}
            </span>
          </div>
          <p className="text-sm text-text-secondary">
            {connected ? fakeHandle : "Click connect to link your account"}
          </p>
        </div>
      </div>
      <Button variant={connected ? "secondary" : "primary"} onClick={() => setModalOpen(true)}>
        {connected ? "Reconnect" : "Connect Account"}
      </Button>
      {modalOpen && (
        <ConnectAccountModal
          personaId={personaId}
          platform={platform}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}
