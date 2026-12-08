import { z } from 'zod';

// Mirrors GrantWhatsAppCreditsRequest on the backend: 1 to 10,000 messages, a reason of at most 500 characters,
// and an optional key (at most 64 characters) that makes a repeated send grant once.
export const MAX_WHATSAPP_CREDIT_GRANT = 10000;

export const grantWhatsAppCreditsSchema = z.object({
  quantity: z.coerce
    .number({ invalid_type_error: 'Enter how many messages to give.' })
    .int('Messages must be a whole number.')
    .min(1, 'Give at least 1 message.')
    .max(MAX_WHATSAPP_CREDIT_GRANT, 'One grant can give at most 10,000 messages.'),
  reason: z
    .string({ required_error: 'A reason is required.' })
    .trim()
    .min(1, 'A reason is required.')
    .max(500, 'The reason must be 500 characters or fewer.'),
  grantKey: z.string().trim().max(64, 'The grant key must be 64 characters or fewer.').optional(),
});

export type GrantWhatsAppCreditsSchema = z.infer<typeof grantWhatsAppCreditsSchema>;
