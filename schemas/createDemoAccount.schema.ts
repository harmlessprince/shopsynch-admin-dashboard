import * as zod from 'zod';
import { DEMO_MODES } from './growth.schema.ts';

const createDemoAccountZodSchema = zod
    .object({
        registrationType: zod.enum(['STARTER', 'REGISTERED']),
        demoMode: zod.enum(DEMO_MODES),
        ownerName: zod.string().trim().min(1, { message: 'Owner name is required' }),
        ownerEmail: zod.string().trim().min(1, { message: 'Owner email is required' }).email({ message: 'Must be a valid email address' }),
        businessName: zod.string().trim().min(1, { message: 'Business / store name is required' }),
        password: zod.string().trim().optional(),
        planCode: zod.string().trim().optional(),
        lifetimeSubscription: zod.boolean(),
        subscriptionDurationDays: zod.number().int().min(1, { message: 'Subscription must last at least 1 day' }).optional(),
        emailVerified: zod.boolean(),
        requirePasswordReset: zod.boolean(),
        addPlaceholderBankAccount: zod.boolean(),
        complianceStage: zod.enum(['NONE', 'SUBMITTED', 'APPROVED', 'REJECTED']),
    })
    .superRefine((data, ctx) => {
        if (data.lifetimeSubscription) return;
        if (!data.planCode) {
            ctx.addIssue({ code: zod.ZodIssueCode.custom, path: ['planCode'], message: 'Select a plan' });
        }
        if (!data.subscriptionDurationDays) {
            ctx.addIssue({ code: zod.ZodIssueCode.custom, path: ['subscriptionDurationDays'], message: 'Enter how many days the subscription lasts' });
        }
    });

/**
 * Turns the create demo account form into the API payload.
 * The duration choice is a preset number of days, "custom" (uses customDays) or "lifetime".
 */
export function buildCreateDemoAccountPayload(form: {
    durationChoice: string;
    customDays: number;
    [key: string]: unknown;
}) {
    const lifetimeSubscription = form.durationChoice === 'lifetime';
    const durationDays = form.durationChoice === 'custom' ? Number(form.customDays) : Number(form.durationChoice);
    const parsed = createDemoAccountZodSchema.safeParse({
        ...form,
        password: form.password || undefined,
        lifetimeSubscription,
        subscriptionDurationDays: lifetimeSubscription || !Number.isFinite(durationDays) ? undefined : durationDays,
        planCode: lifetimeSubscription ? undefined : form.planCode,
    });
    if (!parsed.success) {
        return { success: false as const, error: parsed.error.issues[0].message };
    }
    return { success: true as const, payload: parsed.data };
}
