import { toTypedSchema } from '@vee-validate/zod';
import * as zod from 'zod';
import { DEMO_MODES } from './growth.schema';

export const registerMerchantZodSchema = zod
    .object({
        ownerName: zod.string()
            .trim()
            .min(1, { message: 'Owner name is required' }),
        ownerEmail: zod.string()
            .trim()
            .min(1, { message: 'Owner email is required' })
            .email({ message: 'Must be a valid email address' }),
        businessName: zod.string()
            .trim()
            .min(1, { message: 'Business / store name is required' }),
        password: zod.string().trim().optional(),
        isDemoStore: zod.boolean().optional().default(false),
        demoMode: zod.union([zod.enum(DEMO_MODES), zod.literal(''), zod.null()]).optional(),
        hidePoweredByBadge: zod.boolean().optional().default(false),
    })
    .superRefine((data, ctx) => {
        if (data.isDemoStore && (!data.demoMode || !DEMO_MODES.includes(data.demoMode))) {
            ctx.addIssue({
                code: zod.ZodIssueCode.custom,
                path: ['demoMode'],
                message: 'Demo mode is required when registering an official demo store',
            });
        }
    });

export const registerMerchantSchema = toTypedSchema(registerMerchantZodSchema);

export const registerMerchantPayloadSchema = registerMerchantZodSchema.transform((data) => ({
    ownerName: data.ownerName,
    ownerEmail: data.ownerEmail,
    businessName: data.businessName,
    password: data.password || undefined,
    isDemoStore: Boolean(data.isDemoStore),
    demoMode: data.isDemoStore ? (data.demoMode || undefined) : undefined,
    hidePoweredByBadge: Boolean(data.hidePoweredByBadge),
}));

export const generateLiveSubaccountPayloadSchema = zod.object({
    gateway: zod.enum(['PAYSTACK', 'MONNIFY']).default('PAYSTACK'),
});
