import { z } from "zod";

export const createEventSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  date: z.string().trim().min(1, "Date is required"),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
