import { z } from "zod";

export const createEventSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  date: z
    .string()
    .trim()
    .min(1, "Date is required")
    .refine((value) => !Number.isNaN(new Date(value).getTime()), "Date is invalid")
    .refine((value) => {
      const year = new Date(value).getFullYear();
      return year >= 1900 && year <= 2999;
    }, "Date is out of range"),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
