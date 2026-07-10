import { getSession } from "@/services/auth/session";

export default async function DashboardPage() {
  const session = await getSession();

  return (
    <main className="flex flex-1 flex-col gap-4 p-8">
      <h1 className="text-2xl font-semibold text-text-primary">Dashboard</h1>
      <p className="text-text-secondary">Signed in as {session?.email}</p>
      <p className="text-text-secondary">
        Analytics land here in a later phase. Create a persona to get started.
      </p>
    </main>
  );
}
