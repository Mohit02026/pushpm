import { getSession } from "@/services/auth/session";
import { getGlobalStats, getGlobalTrend, getGlobalPlatformMix, getGlobalExecutionQuality } from "@/services/analytics";
import { StatCard } from "@/components/charts/StatCard";
import { LineChart } from "@/components/charts/LineChart";
import { BarChart } from "@/components/charts/BarChart";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 18) return "Good Afternoon";
  return "Good Evening";
}

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) return null;

  const [stats, trend, platformMix, executionQuality] = await Promise.all([
    getGlobalStats(session.userId),
    getGlobalTrend(session.userId),
    getGlobalPlatformMix(session.userId),
    getGlobalExecutionQuality(session.userId),
  ]);

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">{greeting()}, {session.email.split("@")[0]}</h1>
        <p className="text-text-secondary">Take a look at your dashboard.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Generations"
          value={stats.totalGenerations.count}
          badge={`${stats.totalGenerations.successRate}%`}
          detail={`Succeeded: ${stats.totalGenerations.succeeded} | Failed: ${stats.totalGenerations.failed}`}
        />
        <StatCard
          label="Output Inventory"
          value={`${stats.outputInventory.total} assets`}
          badge={`${stats.outputInventory.socialPosts} posts`}
          detail={`Blogs ${stats.outputInventory.blogs}, News ${stats.outputInventory.news}, Images ${stats.outputInventory.images}`}
        />
        <StatCard
          label="Persona Coverage"
          value={`${stats.personaCoverage.count} personas`}
          badge={`${stats.personaCoverage.automated} automated`}
          detail="Automation readiness"
        />
        <StatCard
          label="Connected Accounts"
          value={stats.connectedAccounts.count}
          badge={`${Object.keys(stats.connectedAccounts.byPlatform).length} platforms`}
          detail={Object.entries(stats.connectedAccounts.byPlatform)
            .map(([platform, count]) => `${platform[0].toUpperCase() + platform.slice(1)} ${count}`)
            .join(", ") || "No accounts connected"}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <LineChart
          title="Generation trend"
          subtitle="Daily output trend by type"
          data={trend}
          xKey="date"
          series={[
            { key: "total", label: "Total", color: "var(--danger)" },
            { key: "social", label: "Social", color: "var(--secondary)" },
            { key: "blog", label: "Blog", color: "var(--primary)" },
            { key: "news", label: "News", color: "var(--warning)" },
          ]}
        />
        <BarChart
          title="Platform mix"
          subtitle="Distribution of generated social posts by platform"
          data={platformMix}
          categoryKey="platform"
          series={[{ key: "count", label: "Posts", color: "var(--primary)" }]}
        />
      </div>

      <BarChart
        title="Execution quality"
        subtitle="Success and failure trend over time"
        data={executionQuality}
        categoryKey="date"
        series={[
          { key: "succeeded", label: "Succeeded", color: "var(--success)" },
          { key: "failed", label: "Failed", color: "var(--danger)" },
        ]}
      />
    </main>
  );
}
