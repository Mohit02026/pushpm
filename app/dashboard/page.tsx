import { getSession } from "@/services/auth/session";
import { LogoutButton } from "@/components/auth/LogoutButton";

export default async function DashboardPage() {
  const session = await getSession();

  return (
    <main className="flex flex-1 flex-col gap-4 p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-text-primary">Dashboard</h1>
        <LogoutButton />
      </div>
      <p className="text-text-secondary">Signed in as {session?.email}</p>
    </main>
  );
}
