import { z } from 'zod';

// Mirrors AdminResyncMerchantsRequest and AdminPreviewMerchantResyncRequest in ecommerceapi.
export const RESYNC_BATCH_SIZE = 10;

const tenantIdField = z.string().trim().min(1, 'A store id cannot be blank.');

export const resyncMerchantsSchema = z.object({
  tenantIds: z
    .array(tenantIdField)
    .min(1, 'Enter at least one store id.')
    .max(RESYNC_BATCH_SIZE, `Send at most ${RESYNC_BATCH_SIZE} stores at a time.`),
});

// An empty list checks every store.
export const previewMerchantResyncSchema = z.object({
  tenantIds: z.array(tenantIdField).max(50, 'Check at most 50 named stores at a time.'),
});

export type ResyncMerchantsPayload = z.infer<typeof resyncMerchantsSchema>;

// Store ids arrive pasted, split by commas, spaces or new lines.
export function parseTenantIds(text: string): string[] {
  return [...new Set(text.split(/[\s,]+/).map((id) => id.trim()).filter(Boolean))];
}

export function chunkTenantIds(tenantIds: string[], size: number = RESYNC_BATCH_SIZE): string[][] {
  const batches: string[][] = [];
  for (let start = 0; start < tenantIds.length; start += size) {
    batches.push(tenantIds.slice(start, start + size));
  }
  return batches;
}
