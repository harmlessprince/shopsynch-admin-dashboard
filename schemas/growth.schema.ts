import { z } from 'zod';

export const DEMO_MODES = [
  'RETAIL',
  'BOOKING',
  'PREORDER',
  'MADE_TO_ORDER',
  'SCHEDULED_WINDOW',
] as const;

export type DemoMode = (typeof DEMO_MODES)[number];

export const PRICING_FEEDBACK_REASONS = [
  'PRICING_TOO_HIGH',
  'UNSURE_WHICH_PLAN',
  'MISSING_FEATURE',
  'WANT_LIVE_DEMO',
  'JUST_COMPARING',
] as const;

export type PricingFeedbackReason = (typeof PRICING_FEEDBACK_REASONS)[number];

export const UpdateDemoStorePayloadSchema = z
  .object({
    isDemoStore: z.boolean(),
    demoMode: z.enum(DEMO_MODES).nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.isDemoStore && !data.demoMode) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['demoMode'],
        message: 'Select a demo mode when enabling an official demo store.',
      });
    }
    if (!data.isDemoStore && data.demoMode !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['demoMode'],
        message: 'Demo mode must be null when disabling an official demo store.',
      });
    }
  });

export type UpdateDemoStorePayload = z.infer<typeof UpdateDemoStorePayloadSchema>;

export const UpdatePoweredByBadgePayloadSchema = z.object({
  hidePoweredByBadge: z.boolean(),
});

export type UpdatePoweredByBadgePayload = z.infer<typeof UpdatePoweredByBadgePayloadSchema>;
