import { z } from "zod";

const tagList = z.array(z.string().trim().min(1)).default([]);

export const preferredToneOptions = [
  "casual",
  "friendly",
  "professional",
  "creative",
  "authoritative",
] as const;

export const detailLevelOptions = ["concise", "balanced", "detailed"] as const;

export const formalityLevelOptions = ["casual", "semi-formal", "formal"] as const;

export const contentComplexityOptions = ["beginner", "intermediate", "advanced"] as const;

export const personaSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  description: z.string().trim().min(1, "Description is required").max(300),
  avatarUrl: z.string().trim().url().optional().or(z.literal("")),

  contextSummary: z.string().trim().min(1, "Context summary is required").max(2000),
  userProfile: z.string().trim().min(1, "User profile is required").max(2000),

  keyTraits: tagList,
  primaryInterests: tagList,
  professionalSkills: tagList,
  personalInterests: tagList,
  learningAreas: tagList,
  contentTopics: tagList,
  contentFormats: tagList,
  generationGuidelines: tagList,

  preferredTone: z.enum(preferredToneOptions),
  detailLevel: z.enum(detailLevelOptions),
  formalityLevel: z.enum(formalityLevelOptions),
  contentComplexity: z.enum(contentComplexityOptions),
});

export type PersonaInput = z.infer<typeof personaSchema>;
