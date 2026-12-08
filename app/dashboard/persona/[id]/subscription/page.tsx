import { mockBillingEnabled } from "@/lib/mockBilling";
import { getSession } from "@/services/auth/session";
import { orNotFound } from "../orNotFound";
import { getSubscription } from "@/services/billing";
import { PLANS, PLAN_DETAILS } from "@/services/billing/plans";
import { PlanCard } from "@/components/billing/PlanCard";

export default async function SubscriptionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  const subscription = session ? await orNotFound(getSubscription(session.userId, id)) : null;

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">Subscription</h1>
        <p className="text-text-secondary">
          {mockBillingEnabled()
            ? "Choose or change the subscription for this persona. Active plan is highlighted."
            : "Your active plan is highlighted. Plan changes are not available yet."}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {PLANS.map((plan) => (
          <PlanCard
            key={plan}
            personaId={id}
            plan={plan}
            name={PLAN_DETAILS[plan].name}
            price={PLAN_DETAILS[plan].price}
            socialPosts={PLAN_DETAILS[plan].socialPosts}
            blogs={PLAN_DETAILS[plan].blogs}
            urlScrapes={PLAN_DETAILS[plan].urlScrapes}
            isActive={subscription?.plan === plan}
            isPopular={plan === "pro"}
            canChoose={mockBillingEnabled()}
          />
        ))}
      </div>
    </main>
  );
}
