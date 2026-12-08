const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

// Missing means the default; anything that is not a positive whole number is rejected, and large values are capped.
export function parseLimit(params: URLSearchParams): number | null {
  const raw = params.get("limit");
  if (raw === null || raw === "") return DEFAULT_LIMIT;
  if (!/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  if (value < 1) return null;
  return Math.min(value, MAX_LIMIT);
}
