import { z } from "zod";

export const moderateProductSchema = z.object({
  reason: z.string().trim().max(500, "Reason must be 500 characters or fewer").optional().default(""),
});

export type ModerateProductPayload = z.infer<typeof moderateProductSchema>;
