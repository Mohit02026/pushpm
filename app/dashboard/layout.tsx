import { redirect } from "next/navigation";
import { getSession } from "@/services/auth/session";
import { listPersonas } from "@/services/persona";
import { prisma } from "@/lib/prisma";
import { Sidebar, SidebarContent } from "@/components/dashboard/Sidebar";
import { MobileNav } from "@/components/dashboard/MobileNav";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const [user, personas] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.userId } }),
    listPersonas(session.userId),
  ]);

  if (!user) redirect("/login");

  const sidebarProps = {
    personas: personas.map((p) => ({ id: p.id, name: p.name })),
    userName: user.name,
    userEmail: user.email,
    credits: user.credits,
  };

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <MobileNav>
        <SidebarContent {...sidebarProps} compact />
      </MobileNav>
      <Sidebar {...sidebarProps} />
      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">{children}</div>
    </div>
  );
}
