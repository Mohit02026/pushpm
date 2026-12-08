import { getSession } from "@/services/auth/session";
import { orNotFound } from "../orNotFound";
import { listSocialPosts, personaTimezone, DEFAULT_TIMEZONE } from "@/services/social-posts";
import { listConnections } from "@/services/social-connections";
import { listMedia } from "@/services/media";
import { GeneratePanel } from "@/components/content/GeneratePanel";
import { PostCard } from "@/components/content/PostCard";
import { SyncGhlButton } from "@/components/content/SyncGhlButton";

export default async function SocialPostsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  const [posts, connections, media, timezone] = session
    ? await orNotFound(
        Promise.all([
          listSocialPosts(session.userId, id),
          listConnections(session.userId, id),
          listMedia(session.userId, id),
          personaTimezone(id),
        ])
      )
    : [[], [], [], DEFAULT_TIMEZONE];

  const mediaOptions = media
    .filter((asset) => /\.(png|jpe?g)$/i.test(asset.url))
    .map((asset) => ({
      id: asset.id,
      url: asset.url,
      label: asset.title ?? (asset.prompt ? asset.prompt.slice(0, 40) : "Uploaded image"),
    }));

  const connectedPlatforms = new Set<string>(
    connections.filter((c) => c.connected).map((c) => c.platform)
  );
  const ghlPlatforms = new Set<string>(
    connections.filter((c) => c.connected && c.provider === "ghl").map((c) => c.platform)
  );

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-text-primary">Social Media Posts</h1>
          <p className="text-text-secondary">
            Manage your AI-generated social media content ({posts.length} total)
          </p>
        </div>
        {ghlPlatforms.size > 0 && <SyncGhlButton personaId={id} />}
      </div>

      <GeneratePanel personaId={id} media={mediaOptions.map(({ id: optionId, label }) => ({ id: optionId, label }))} />

      {posts.length === 0 ? (
        <p className="text-text-secondary">No posts yet. Generate your first batch.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              personaId={id}
              post={post}
              timezone={timezone}
              mediaOptions={mediaOptions}
              connected={connectedPlatforms.has(post.platform)}
              viaGhl={ghlPlatforms.has(post.platform)}
            />
          ))}
        </div>
      )}
    </main>
  );
}
