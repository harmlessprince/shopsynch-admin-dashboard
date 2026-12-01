import { z } from 'zod';

// Mirrors AdminResyncMerchantsRequest in ecommerceapi: at most 50 non-blank store ids per call.
export const resyncMerchantsSchema = z.object({
  tenantIds: z
    .array(z.string().trim().min(1, 'A store id cannot be blank.'))
    .min(1, 'Enter at least one store id.')
    .max(50, 'Send at most 50 stores at a time.'),
});

export type ResyncMerchantsPayload = z.infer<typeof resyncMerchantsSchema>;

// Store ids arrive pasted, split by commas, spaces or new lines.
export function parseTenantIds(text: string): string[] {
  return [...new Set(text.split(/[\s,]+/).map((id) => id.trim()).filter(Boolean))];
}
