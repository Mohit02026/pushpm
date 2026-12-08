"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { Plan } from "@/services/billing/plans";

export function PlanCard({
  personaId,
  plan,
  name,
  price,
  socialPosts,
  blogs,
  urlScrapes,
  isActive,
  isPopular,
  canChoose,
}: {
  personaId: string;
  plan: Plan;
  name: string;
  price: number;
  socialPosts: number;
  blogs: number;
  urlScrapes: number;
  isActive: boolean;
  isPopular: boolean;
  canChoose: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleChoose() {
    const confirmed = window.confirm(
      `Switch this persona to the ${name} plan ($${price}/month)? This grants credits immediately (mock checkout, no real charge).`
    );
    if (!confirmed) return;

    setLoading(true);
    await fetch(`/api/personas/${personaId}/subscription`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan }),
    });
    setLoading(false);
    router.refresh();
  }

  return (
    <div
      className={`flex flex-col gap-4 rounded-lg border p-6 ${
        isActive ? "border-primary bg-primary/5" : "border-surface-border bg-surface"
      }`}
    >
      {isPopular && !isActive && (
        <span className="w-fit rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-white">
          Most Popular
        </span>
      )}
      {isActive && (
        <span className="w-fit rounded-full bg-success/15 px-2 py-0.5 text-xs font-medium text-success">
          Active Plan
        </span>
      )}
      <h3 className="text-xl font-semibold text-text-primary">{name}</h3>
      <p className="font-mono text-3xl font-semibold text-text-primary">
        ${price}
        <span className="text-sm font-normal text-text-secondary"> / persona / month</span>
      </p>
      <ul className="flex flex-col gap-2 text-sm text-text-secondary">
        <li className="flex items-center gap-2">
          <Check className="h-4 w-4 text-success" aria-hidden />
          {socialPosts} Social Posts
        </li>
        <li className="flex items-center gap-2">
          <Check className="h-4 w-4 text-success" aria-hidden />
          {blogs} Blogs
        </li>
        <li className="flex items-center gap-2">
          <Check className="h-4 w-4 text-success" aria-hidden />
          {urlScrapes} URL Scrapes
        </li>
      </ul>
      <Button
        variant={isActive ? "secondary" : "primary"}
        loading={loading}
        disabled={isActive || !canChoose}
        onClick={handleChoose}
      >
        {isActive ? "Current Plan" : canChoose ? `Choose ${name}` : "Unavailable"}
      </Button>
    </div>
  );
}
