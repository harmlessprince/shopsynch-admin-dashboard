import { z } from 'zod';

export const planAreaValues = ['none', 'view', 'manage'] as const;

/** A blank limit field means "not set" (unlimited); anything else must be a whole number of 0 or more. 0 is a real value. */
export const limitRuleEditSchema = z.preprocess(
  (v) => (v === undefined || v === null || String(v).trim() === '' ? undefined : String(v).trim()),
  z
    .string()
    .regex(/^\d+$/, 'Enter a whole number of 0 or more, or leave it empty for no cap.')
    .transform(Number)
    .refine((n) => Number.isSafeInteger(n), 'That number is too large.')
    .optional(),
);

export const featureRuleEditSchema = z.boolean({ invalid_type_error: 'Choose on or off.' });

/** A blank access level means "not set" (the backend default applies). */
export const areaRuleEditSchema = (allowed: readonly string[]) =>
  z.preprocess(
    (v) => (v === undefined || v === null || v === '' ? undefined : v),
    z.string().refine((v) => allowed.includes(v), `Choose one of: ${allowed.join(', ')}.`).optional(),
  );

/** Rules the catalogue does not know are edited by their runtime type. A number cannot be blank. */
export const otherNumberEditSchema = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim() : v),
  z
    .string({ invalid_type_error: 'Enter a number.' })
    .min(1, 'Enter a number.')
    .transform(Number)
    .refine((n) => Number.isFinite(n), 'Enter a number.'),
);
export const otherStringEditSchema = z.string();
export const otherBooleanEditSchema = z.boolean();

/** Typed rule values as sent to the API: booleans, numbers, strings; unknown legacy values pass through untouched. */
export const planRulesSchema = z.record(z.string(), z.unknown()).superRefine((rules, ctx) => {
  for (const [code, value] of Object.entries(rules)) {
    if (typeof value === 'number' && !Number.isFinite(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [code], message: 'Enter a valid number.' });
    }
  }
});

const optionalApiCount = z.number().int('Must be a whole number.').min(0, 'Cannot be negative.').nullable().optional();

/**
 * The API usage policy of a plan version, lenient on purpose: known fields are typed, any other key is kept as it is.
 * (The plan editor's stricter apiUsagePolicySchema is for new plan edits, not for copies of old versions.)
 */
export const planVersionApiPolicySchema = z
  .object({
    includedMonthlyCalls: optionalApiCount,
    overageBlockSizeCalls: optionalApiCount,
    overagePricePerBlock: optionalApiCount,
    liveRateLimitPerMinute: optionalApiCount,
    testRateLimitPerMinute: optionalApiCount,
    testMonthlySafetyCap: optionalApiCount,
    quotaWarningThresholdPercent: optionalApiCount,
    quotaLimitThresholdPercent: optionalApiCount,
    liveKeysAllowed: z.boolean().nullable().optional(),
    enforcementMode: z.string().nullable().optional(),
    testCapEnforcementMode: z.string().nullable().optional(),
  })
  .passthrough();
