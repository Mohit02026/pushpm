import { z } from "zod";

export const SCHEDULED_AT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

const scheduledAt = z.string().regex(SCHEDULED_AT_PATTERN, "Invalid date and time");
const hashtag = z.string().trim().regex(/^#?[\p{L}\p{N}_]{1,40}$/u, "Invalid hashtag");

export const generateSchema = z
  .object({
    platform: z.enum(["instagram", "facebook", "twitter", "linkedin"]).optional(),
    theme: z.string().trim().min(5).max(300).optional(),
    mediaAssetId: z.string().min(1).max(64).optional(),
  })
  .strict();

export const updatePostSchema = z
  .object({
    hook: z.string().trim().min(1).max(500).optional(),
    body: z.string().trim().max(5000).optional(),
    hashtags: z.array(hashtag).max(15).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Nothing to update");

export const publishSchema = z
  .object({ scheduledAt: scheduledAt.optional(), allowSimilar: z.boolean().optional() })
  .strict();

export const rescheduleSchema = z.object({ scheduledAt, allowSimilar: z.boolean().optional() }).strict();

export type UpdatePostInput = z.infer<typeof updatePostSchema>;
