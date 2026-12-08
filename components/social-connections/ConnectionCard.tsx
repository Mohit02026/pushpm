"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
  handle,
  provider,
  hasSavedGhl,
}: {
  personaId: string;
  platform: string;
  connected: boolean;
  handle: string | null;
  provider: string | null;
  hasSavedGhl: boolean;
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  async function handleDisconnect() {
    setDisconnecting(true);
    await fetch(`/api/personas/${personaId}/social-connections`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ platform }),
    });
    setDisconnecting(false);
    router.refresh();
  }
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
            {connected ? handle : "Click connect to link your account"}
            {connected && provider === "ghl" && " via GoHighLevel"}
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        {connected && (
          <Button variant="secondary" loading={disconnecting} onClick={handleDisconnect}>
            Disconnect
          </Button>
        )}
        <Button variant={connected ? "secondary" : "primary"} onClick={() => setModalOpen(true)}>
          {connected ? "Reconnect" : "Connect Account"}
        </Button>
      </div>
      {modalOpen && (
        <ConnectAccountModal
          personaId={personaId}
          platform={platform}
          hasSavedGhl={hasSavedGhl}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}
