export const PLANS = ["base", "pro", "premium"] as const;
export type Plan = (typeof PLANS)[number];

export const PLAN_DETAILS: Record<
  Plan,
  { name: string; price: number; socialPosts: number; blogs: number; urlScrapes: number; creditGrant: number }
> = {
  base: { name: "Base", price: 25, socialPosts: 20, blogs: 5, urlScrapes: 5, creditGrant: 500 },
  pro: { name: "Pro", price: 50, socialPosts: 40, blogs: 10, urlScrapes: 10, creditGrant: 1000 },
  premium: { name: "Premium", price: 100, socialPosts: 80, blogs: 20, urlScrapes: 20, creditGrant: 2000 },
};

export const CREDIT_COSTS: Record<string, number> = {
  blog: 10,
  social: 5,
  news: 2,
  media: 8,
};
