import Image from "next/image";
import { getSession } from "@/services/auth/session";
import { listMedia } from "@/services/media";
import { MediaSubNav } from "@/components/media/MediaSubNav";
import { UploadButton } from "@/components/media/UploadButton";

export default async function MediaGalleryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  const assets = session ? await listMedia(session.userId, id) : [];

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">Media Gallery</h1>
          <p className="text-text-secondary">
            Manage your uploaded and generated media ({assets.length} total)
          </p>
        </div>
        <UploadButton personaId={id} />
      </div>

      <MediaSubNav personaId={id} />

      {assets.length === 0 ? (
        <p className="text-text-secondary">No media yet. Upload a file or generate an image.</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {assets.map((asset) => (
            <div
              key={asset.id}
              className="flex flex-col gap-2 overflow-hidden rounded-lg border border-surface-border bg-surface"
            >
              <div className="relative aspect-square w-full bg-background">
                {asset.source === "ai" && (
                  <span className="absolute left-2 top-2 z-10 rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-white">
                    AI
                  </span>
                )}
                <Image
                  src={asset.url}
                  alt={asset.prompt ?? "Uploaded media"}
                  fill
                  unoptimized
                  className="object-cover"
                />
              </div>
              <p className="truncate px-2 pb-2 text-xs text-text-secondary">
                {asset.prompt ?? "Uploaded file"}
              </p>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
