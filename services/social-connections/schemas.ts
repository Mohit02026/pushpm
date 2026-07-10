import { z } from "zod";

export const CONNECTION_PLATFORMS = ["instagram", "twitter", "linkedin", "facebook"] as const;

export const connectPlatformSchema = z.object({
  platform: z.enum(CONNECTION_PLATFORMS),
  handle: z.string().trim().min(1, "Handle is required").max(50),
});

export type ConnectPlatformInput = z.infer<typeof connectPlatformSchema>;
