import { toTypedSchema } from '@vee-validate/zod';
import * as zod from 'zod';

// The body of POST /v1/admin/merchants/{tenantId}/lifecycle/send-test.
export const sendTestEmailPayloadSchema = zod.object({
    recipientEmail: zod.string().trim().email({ message: 'Must be a valid email address' }),
});

// The body of PUT /v1/admin/merchants/{tenantId}/lifecycle/test-enabled.
export const updateTestEnabledPayloadSchema = zod.object({
    enabled: zod.boolean(),
});

// The recipient box in the preview modal.
export const sendTestEmailFormSchema = toTypedSchema(
    zod.object({
        recipientEmail: zod
            .string()
            .trim()
            .min(1, { message: 'Enter the email address to send the test to' })
            .email({ message: 'Must be a valid email address' }),
    })
);

export const LIFECYCLE_TIP_STAGES = [
    'SETUP_INCOMPLETE',
    'NO_PRODUCTS',
    'NO_VISITORS',
    'VISITORS_NO_SALES',
    'FIRST_SALE',
    'SELLING',
    'SLIPPING',
    'DORMANT',
] as const;

// The copy fields the create and update endpoints share.
const tipCopyShape = {
    stage: zod.enum(LIFECYCLE_TIP_STAGES, { message: 'Choose a stage' }),
    triggerKey: zod.string().trim().min(1, { message: 'Choose when this tip applies' }),
    priority: zod.number({ message: 'Priority must be a number' }).int().min(0, { message: 'Priority must be zero or greater' }),
    subject: zod.string().trim().min(1, { message: 'Email subject is required' }),
    title: zod.string().trim().min(1, { message: 'Tip title is required' }),
    body: zod.string().trim().min(1, { message: 'Tip body is required' }),
    ctaLabel: zod.string().trim().min(1, { message: 'Button label is required' }),
    ctaPath: zod.string().trim().min(1, { message: 'Button link is required' }),
    active: zod.boolean(),
};

// The body of POST /v1/admin/merchants/lifecycle/tips. The key is permanent: the update endpoint has no key field.
export const createLifecycleTipPayloadSchema = zod.object({
    key: zod
        .string()
        .trim()
        .min(1, { message: 'Tip key is required' })
        .regex(/^[a-z0-9_]+$/, { message: 'Use lowercase letters, numbers and underscores only' }),
    ...tipCopyShape,
});

// The body of PUT /v1/admin/merchants/lifecycle/tips/{id}.
export const updateLifecycleTipPayloadSchema = zod.object(tipCopyShape);

// The tip form. When editing, the key is read-only and already holds a valid value.
export const lifecycleTipFormSchema = toTypedSchema(
    zod.object({
        key: zod
            .string()
            .trim()
            .min(1, { message: 'Tip key is required' })
            .regex(/^[a-z0-9_]+$/, { message: 'Use lowercase letters, numbers and underscores only' }),
        ...tipCopyShape,
    })
);

// The body of POST /v1/admin/merchants/lifecycle/run. Both fields are optional on the backend.
export const triggerLifecycleRunPayloadSchema = zod.object({
    forceSend: zod.boolean().optional(),
    weekStartDate: zod
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Use the format YYYY-MM-DD' })
        .optional(),
});
