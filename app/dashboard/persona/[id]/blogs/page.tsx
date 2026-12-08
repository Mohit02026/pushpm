import { orNotFound } from "../orNotFound";
import { getSession } from "@/services/auth/session";
import { listBlogs } from "@/services/blogs";
import { GenerateButton } from "@/components/content/GenerateButton";
import { StatusPill } from "@/components/ui/StatusPill";

export default async function BlogsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  const blogs = session ? await orNotFound(listBlogs(session.userId, id)) : [];

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">Generated Content</h1>
          <p className="text-text-secondary">
            View and manage your AI-generated articles ({blogs.length} items)
          </p>
        </div>
        <GenerateButton endpoint={`/api/personas/${id}/blogs`} />
      </div>

      {blogs.length === 0 ? (
        <p className="text-text-secondary">No blog posts yet. Generate your first one.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {blogs.map((blog) => (
            <div
              key={blog.id}
              className="flex flex-col gap-3 rounded-lg border border-surface-border bg-surface p-5"
            >
              <div className="flex items-center justify-between">
                <StatusPill status={blog.status} />
                <span className="text-xs text-text-secondary">{blog.readMinutes} min read</span>
              </div>
              <p className="font-semibold text-text-primary">{blog.title}</p>
              <p className="text-sm text-text-secondary">{blog.excerpt}</p>
              <div className="flex flex-wrap gap-1.5">
                {(blog.tags as string[]).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-primary/15 px-2 py-0.5 text-xs text-text-primary"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
