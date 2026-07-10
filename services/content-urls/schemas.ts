import { z } from "zod";

export const addSourceSchema = z.object({
  url: z.string().trim().url("Enter a valid URL"),
});

export type AddSourceInput = z.infer<typeof addSourceSchema>;
