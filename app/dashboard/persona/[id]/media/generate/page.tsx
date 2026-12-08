import Link from "next/link";
import { ImageIcon } from "lucide-react";
import { MediaSubNav } from "@/components/media/MediaSubNav";
import { GenerateImageForm } from "@/components/media/GenerateImageForm";

export default async function GenerateMediaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">Generate Images</h1>
          <p className="text-text-secondary">Create AI-generated images for this persona</p>
        </div>
        <Link
          href={`/dashboard/persona/${id}/media/gallery`}
          className="flex h-11 items-center justify-center gap-2 self-start rounded-lg border border-surface-border px-4 text-sm font-medium text-text-primary hover:bg-surface-border"
        >
          <ImageIcon className="h-4 w-4" aria-hidden />
          View Gallery
        </Link>
      </div>

      <MediaSubNav personaId={id} />

      <GenerateImageForm personaId={id} />
    </main>
  );
}
