import Image from "next/image";
import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import type { ImageBrief } from "@/services/social-images/brief";
import type { SerializableDuplicate } from "@/services/media/socialImage";

export type SocialImageResponse = {
  asset: { url: string; width: number; height: number; altText: string | null };
  brief: ImageBrief;
  duplicate: SerializableDuplicate | null;
};

const BANNERS = {
  ok: { Icon: CheckCircle2, tone: "border-success text-success", text: "No close match in the used-media registry." },
  similar: {
    Icon: AlertTriangle,
    tone: "border-warning text-warning",
    text: "Looks similar to something already used. Review before posting.",
  },
  duplicate: {
    Icon: XCircle,
    tone: "border-danger text-danger",
    text: "Too close to an image already used. Generate another before posting.",
  },
} as const;

function DuplicateBanner({ duplicate }: { duplicate: SerializableDuplicate | null }) {
  const verdict = duplicate?.verdict ?? "ok";
  const { Icon, tone, text } = BANNERS[verdict];
  return (
    <div role="status" className={`flex flex-col gap-2 rounded-lg border bg-surface p-4 ${tone}`}>
      <p className="flex items-center gap-2 text-sm font-medium">
        <Icon className="h-4 w-4" aria-hidden />
        {text}
      </p>
      {duplicate?.matches.slice(0, 3).map((match) => (
        <p key={`${match.label}-${match.usedAt}`} className="text-xs text-text-secondary">
          {match.label ?? match.source} ({match.platform ?? "any platform"}, {match.usedAt.slice(0, 10)})
        </p>
      ))}
    </div>
  );
}

function BriefRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase text-text-secondary">{label}</dt>
      <dd className="text-sm text-text-primary">{children}</dd>
    </div>
  );
}

function BriefCard({ brief }: { brief: ImageBrief }) {
  return (
    <dl className="flex flex-col gap-3 break-words rounded-lg border border-surface-border bg-surface p-4">
      <BriefRow label="Title">{brief.title}</BriefRow>
      <BriefRow label="Family">{brief.family}</BriefRow>
      <BriefRow label="Concept">{brief.concept}</BriefRow>
      <BriefRow label="Prompt">{brief.prompt}</BriefRow>
      <BriefRow label="Alt text">{brief.alt_text}</BriefRow>
      <BriefRow label="Keywords">{brief.keywords.join(", ")}</BriefRow>
      {brief.risk_flags.length > 0 && <BriefRow label="Risk flags">{brief.risk_flags.join("; ")}</BriefRow>}
    </dl>
  );
}

export function SocialImageResult({ result }: { result: SocialImageResponse }) {
  const { asset, brief, duplicate } = result;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <DuplicateBanner duplicate={duplicate} />
      <div
        className="relative w-full max-w-full overflow-hidden rounded-lg border border-surface-border"
        style={{ aspectRatio: `${asset.width} / ${asset.height}` }}
      >
        <Image src={asset.url} alt={asset.altText ?? brief.alt_text} fill unoptimized className="object-cover" />
      </div>
      <BriefCard brief={brief} />
    </div>
  );
}
