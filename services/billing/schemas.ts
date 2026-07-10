import { z } from "zod";
import { PLANS } from "./plans";

export const choosePlanSchema = z.object({
  plan: z.enum(PLANS),
});

export type ChoosePlanInput = z.infer<typeof choosePlanSchema>;
