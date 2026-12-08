import { MediaSubNav } from "@/components/media/MediaSubNav";
import { SocialImageForm } from "@/components/media/SocialImageForm";

export default async function SocialImagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-8">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">Create Social Image</h1>
        <p className="text-text-secondary">
          An art director writes a brief from your topic, renders the image and checks it against everything already used.
        </p>
      </div>

      <MediaSubNav personaId={id} />

      <SocialImageForm personaId={id} />
    </main>
  );
}
