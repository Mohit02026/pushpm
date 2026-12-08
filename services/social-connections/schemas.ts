import { z } from "zod";

export const CONNECTION_PLATFORMS = ["instagram", "twitter", "linkedin", "facebook"] as const;

export const connectPlatformSchema = z.object({
  platform: z.enum(CONNECTION_PLATFORMS),
  handle: z.string().trim().min(1, "Handle is required").max(50),
});

export const GHL_PLATFORMS = ["linkedin", "facebook", "instagram"] as const;

// Credentials are optional only as a pair: omit both to reuse the saved ones.
export const connectGhlSchema = z
  .object({
    platform: z.enum(GHL_PLATFORMS),
    locationId: z
      .string()
      .trim()
      .max(64)
      .regex(/^[A-Za-z0-9]*$/, "Location ID must be letters and numbers only")
      .optional(),
    token: z.string().trim().max(500).optional(),
    ghlUserId: z
      .string()
      .trim()
      .max(64)
      .regex(/^[A-Za-z0-9]*$/, "User ID must be letters and numbers only")
      .optional(),
  })
  .strict()
  .refine((value) => Boolean(value.locationId) === Boolean(value.token), {
    message: "Enter both the Location ID and the token",
  });

export const disconnectSchema = z.object({ platform: z.enum(CONNECTION_PLATFORMS) }).strict();

export type ConnectPlatformInput = z.infer<typeof connectPlatformSchema>;
export type ConnectGhlInput = z.infer<typeof connectGhlSchema>;
