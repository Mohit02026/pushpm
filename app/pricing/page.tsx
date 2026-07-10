import Link from "next/link";
import { Check } from "lucide-react";
import { PLAN_DETAILS, PLANS } from "@/services/billing/plans";

export default function PricingPage() {
  return (
    <main className="flex flex-1 flex-col gap-10 px-6 py-16">
      <div className="text-center">
        <h1 className="text-3xl font-semibold text-text-primary">Plans that scale with you</h1>
      </div>

      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-6 sm:grid-cols-3">
        {PLANS.map((plan) => {
          const details = PLAN_DETAILS[plan];
          const isPopular = plan === "pro";
          return (
            <div
              key={plan}
              className={`flex flex-col gap-4 rounded-lg border p-6 ${
                isPopular ? "border-primary bg-primary/5" : "border-surface-border bg-surface"
              }`}
            >
              {isPopular && (
                <span className="w-fit rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-white">
                  Most Popular
                </span>
              )}
              <h2 className="text-xl font-semibold text-text-primary">{details.name}</h2>
              <p className="font-mono text-3xl font-semibold text-text-primary">
                ${details.price}
                <span className="text-sm font-normal text-text-secondary"> / persona / month</span>
              </p>
              <ul className="flex flex-col gap-2 text-sm text-text-secondary">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-success" aria-hidden />
                  {details.socialPosts} Social Posts
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-success" aria-hidden />
                  {details.blogs} Blogs
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-success" aria-hidden />
                  {details.urlScrapes} URL Scrapes
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-success" aria-hidden />
                  Daily News Generation
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-success" aria-hidden />
                  Image Generation
                </li>
              </ul>
              <Link
                href="/register"
                className="mt-auto flex h-11 items-center justify-center rounded-lg bg-primary text-sm font-medium text-white hover:bg-primary/90"
              >
                Get Started
              </Link>
            </div>
          );
        })}
      </div>
    </main>
  );
}
