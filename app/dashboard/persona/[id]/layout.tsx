import { notFound, redirect } from "next/navigation";
import { getSession } from "@/services/auth/session";
import { getPersona, PersonaNotFoundError } from "@/services/persona";
import { PersonaTabs } from "@/components/persona/PersonaTabs";

const TABS = [
  { label: "Analytics", href: "/analytics" },
  { label: "Calendar", href: "/calendar" },
  { label: "Sources", href: "/content-urls/sources" },
  { label: "Scraped Links", href: "/content-urls/scraped-links" },
  { label: "Blogs", href: "/blogs" },
  { label: "Daily News", href: "/news" },
  { label: "Social Posts", href: "/social-posts" },
  { label: "Media", href: "/media/gallery" },
  { label: "Used media", href: "/used-media" },
  { label: "Posting", href: "/posting" },
  { label: "Social Platforms", href: "/social-connections" },
  { label: "API Keys", href: "/api-keys" },
  { label: "Settings", href: "/settings" },
  { label: "Subscription", href: "/subscription" },
];

export default async function PersonaLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;

  let persona;
  try {
    persona = await getPersona(session.userId, id);
  } catch (err) {
    if (err instanceof PersonaNotFoundError) notFound();
    throw err;
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-surface-border px-4 pt-6 sm:px-8 sm:pt-8">
        <h1 className="text-2xl font-semibold text-text-primary">{persona.name}</h1>
        <p className="mb-4 text-text-secondary">{persona.description}</p>
        <PersonaTabs personaId={persona.id} tabs={TABS} />
      </div>
      {children}
    </div>
  );
}
