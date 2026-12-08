import { notFound, redirect } from "next/navigation";
import { getSession } from "@/services/auth/session";
import { PersonaNotFoundError } from "@/services/persona";
import { getPostingSettingsWithSuggestions } from "@/services/posting-settings";
import { PostingSettingsForm } from "@/components/posting/PostingSettingsForm";

export default async function PostingSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;

  let data;
  try {
    data = await getPostingSettingsWithSuggestions(session.userId, id);
  } catch (err) {
    if (err instanceof PersonaNotFoundError) notFound();
    throw err;
  }

  return (
    <main className="flex flex-1 flex-col gap-6 p-4 sm:p-8">
      <div className="w-full max-w-2xl">
        <PostingSettingsForm personaId={id} initialValue={data.settings} suggestions={data.suggestions} />
      </div>
    </main>
  );
}
