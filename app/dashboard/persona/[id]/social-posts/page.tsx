import Link from "next/link";
import { getSession } from "@/services/auth/session";
import { listSocialPosts, PLATFORMS } from "@/services/social-posts";
import { listConnections } from "@/services/social-connections";
import { GenerateButton } from "@/components/content/GenerateButton";
import { PublishButton } from "@/components/content/PublishButton";
import { StatusPill } from "@/components/ui/StatusPill";

export default async function SocialPostsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  const [posts, connections] = session
    ? await Promise.all([listSocialPosts(session.userId, id), listConnections(session.userId, id)])
    : [[], []];

  const connectedPlatforms = new Set<string>(
    connections.filter((c) => c.connected).map((c) => c.platform)
  );

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">Social Media Posts</h1>
          <p className="text-text-secondary">
            Manage your AI-generated social media content ({posts.length} total)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <GenerateButton endpoint={`/api/personas/${id}/social-posts`} label="Generate All Posts" />
          {PLATFORMS.map((platform) => (
            <GenerateButton
              key={platform}
              endpoint={`/api/personas/${id}/social-posts`}
              body={{ platform }}
              label={platform[0].toUpperCase() + platform.slice(1)}
            />
          ))}
        </div>
      </div>

      {posts.length === 0 ? (
        <p className="text-text-secondary">No posts yet. Generate your first batch.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <div
              key={post.id}
              className="flex flex-col gap-3 rounded-lg border border-surface-border bg-surface p-5"
            >
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium capitalize text-text-primary">
                  {post.platform}
                </span>
                <StatusPill status={post.status} />
              </div>
              <p className="font-semibold text-text-primary">{post.hook}</p>
              <p className="whitespace-pre-line text-sm text-text-secondary">{post.body}</p>
              <div className="flex flex-wrap gap-1.5">
                {(post.hashtags as string[]).map((tag) => (
                  <span key={tag} className="text-xs text-primary">
                    #{tag}
                  </span>
                ))}
              </div>
              {post.status === "pending" &&
                (connectedPlatforms.has(post.platform) ? (
                  <PublishButton personaId={id} postId={post.id} />
                ) : (
                  <Link
                    href={`/dashboard/persona/${id}/social-connections`}
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    Connect {post.platform} to post
                  </Link>
                ))}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
