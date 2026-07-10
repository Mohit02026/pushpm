const ENDPOINTS = [
  { method: "GET", name: "BLOG", path: "/api/open/blog" },
  { method: "GET", name: "POSTS", path: "/api/open/posts" },
  { method: "GET", name: "NEWS", path: "/api/open/news" },
  { method: "GET", name: "GALLERY", path: "/api/open/gallery" },
];

export function ApiDocs({ baseUrl }: { baseUrl: string }) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-semibold text-text-primary">Quick Start</h2>
        <p className="mb-2 text-sm text-text-secondary">
          Authenticate your requests using a Bearer token in the Authorization header.
        </p>
        <pre className="overflow-x-auto rounded-lg bg-surface p-4 text-sm text-text-primary">
          <code>{`curl -X GET "${baseUrl}/api/open/blog" \\
  -H "Authorization: Bearer YOUR_API_KEY"`}</code>
        </pre>
      </div>

      <div>
        <h2 className="text-lg font-semibold text-text-primary">Endpoints</h2>
        <div className="flex flex-col gap-2">
          {ENDPOINTS.map((endpoint) => (
            <div
              key={endpoint.path}
              className="flex items-center gap-3 rounded-lg border border-surface-border bg-surface px-4 py-2"
            >
              <span className="rounded bg-success/15 px-2 py-0.5 text-xs font-medium text-success">
                {endpoint.method}
              </span>
              <span className="text-xs font-medium text-text-secondary">{endpoint.name}</span>
              <code className="text-sm text-text-primary">{endpoint.path}</code>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-lg font-semibold text-text-primary">Response Information</h2>
        <p className="text-sm text-text-secondary">
          Success responses return <code>success: true</code> with a <code>data</code> array and
          pagination <code>meta</code>. Error responses return <code>success: false</code> with an
          <code> error</code> message string.
        </p>
      </div>

      <p className="text-sm text-text-secondary">
        Rate Limiting: API requests are currently not rate limited. Please use responsibly.
      </p>
    </div>
  );
}
