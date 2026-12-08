import { orNotFound } from "../orNotFound";
import { getSession } from "@/services/auth/session";
import { getPersonaStats, getPersonaTrend, getPersonaPlatformMix } from "@/services/analytics";
import { StatCard } from "@/components/charts/StatCard";
import { LineChart } from "@/components/charts/LineChart";
import { BarChart } from "@/components/charts/BarChart";

export default async function PersonaAnalyticsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  if (!session) return null;

  const [stats, trend, platformMix] = await orNotFound(Promise.all([
    getPersonaStats(session.userId, id),
    getPersonaTrend(session.userId, id),
    getPersonaPlatformMix(session.userId, id),
  ]));

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total jobs" value={stats.totalJobs.count} />
        <StatCard label="Outputs" value={stats.outputs.total} />
        <StatCard label="Connected accounts" value={stats.connectedAccounts.count} />
        <StatCard
          label="Top failure"
          value={stats.topFailure ? stats.topFailure.count : 0}
          detail={stats.topFailure ? stats.topFailure.type : "No recent failures"}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <LineChart
          title="Daily trend"
          subtitle="Last 30 days of job execution"
          data={trend}
          xKey="date"
          series={[{ key: "total", label: "Total", color: "var(--primary)" }]}
        />
        <BarChart
          title="Platform mix"
          subtitle="Distribution of generated social posts"
          data={platformMix}
          categoryKey="platform"
          series={[{ key: "count", label: "Posts", color: "var(--secondary)" }]}
        />
      </div>
    </main>
  );
}
