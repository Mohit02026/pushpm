function trigrams(text: string) {
  const words = text
    .toLowerCase()
    .replace(/#\w+/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const grams = new Set<string>();
  for (let i = 0; i + 2 < words.length; i++) grams.add(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
  return grams;
}

// Share of the shorter text's word triplets found in the other. Measuring against the shorter side
// catches a reused hook or paragraph inside a longer caption, which plain Jaccard would dilute.
export function captionSimilarity(a: string, b: string) {
  const left = trigrams(a);
  const right = trigrams(b);
  if (!left.size || !right.size) return 0;
  let shared = 0;
  for (const gram of left) if (right.has(gram)) shared++;
  return shared / Math.min(left.size, right.size);
}
