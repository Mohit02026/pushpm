// Contrast framing ("X is not Y. It is Z", "not just X", "less about X, more about Y") reads as
// formulaic, so the owner bans it. The patterns are narrow on purpose: a false positive only costs a retry.
const NEGATED = "(?:isn['’]t|is not|aren['’]t|are not|doesn['’]t|does not|don['’]t|do not|wasn['’]t|won['’]t)";

const PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  { label: "not just / not only", pattern: new RegExp(`\\b(?:not|${NEGATED})\\s+(?:just|only|merely)\\b`, "i") },
  { label: "X, but it isn't Y", pattern: new RegExp(`,\\s*but\\s+(?:it|that|this|they|these|those)\\s+${NEGATED}\\b`, "i") },
  { label: "less about X, more about Y", pattern: /\bless about\b[^.?!]{0,100}\bmore about\b/i },
  {
    label: "X is not Y. It is Z",
    pattern: new RegExp(`\\b${NEGATED}\\b[^.?!]{0,120}[.;,:]\\s*(?:it|that|this|they|these|those|instead)\\b[^.?!]{0,20}\\b(?:means|is|are|feels|looks|takes|works|comes)\\b`, "i"),
  },
  { label: "X, not Y", pattern: /\b[a-z]{3,},\s+not\s+(?:a|an|the|your|just|every|all)\b/i },
];

export function findContrastFraming(text: string): string[] {
  return PATTERNS.filter(({ pattern }) => pattern.test(text)).map(({ label }) => label);
}
