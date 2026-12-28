import {toTypedSchema} from "@vee-validate/zod";
import * as zod from "zod";


export const complianceProfileFormSchema = toTypedSchema(
    zod.object({
        businessTradingName: zod.string()
            .min(1, {message: 'Please enter a trading name'})
            .min(3, {message: 'Trading name should be at least 3 characters'}),

        businessDescription: zod.string()
            .min(1, {message: 'Please enter your business description'})
            .min(3, {message: 'Description should be at least 3 characters'}),

        staffSize: zod.number()
            .min(0, {message: 'Please enter your staff size'}),

        businessExpectedMonthlyIncome: zod.string()
            .min(1, {message: 'Expected monthly income is required'})
            .regex(/^\d+$/, {message: 'Expected monthly income must be a valid number'}),

        industry: zod.string()
            .min(1, {message: 'Please select your business industry'})
            .min(2, {message: 'Industry should be at least 2 characters'}),

        businessType: zod.string()
            .min(1, {message: 'Please select your  business type'})
            .min(2, {message: 'Business type should be at least 2 characters'}),

        businessStorefrontUrl: zod.string()
            .min(1, {message: 'Business storefront URL is required'})
            .url({message: 'Storefront URL must be a valid URL'}),

        businessAddress: zod.string()
            .min(1, {message: 'Business address is required'})
            .min(3, {message: 'Address should be at least 3 characters'}),

        businessState: zod.string()
            .min(1, {message: 'Business state is required'})
            .min(2, {message: 'State should be at least 2 characters'}),

        businessCity: zod.string()
            .min(1, {message: 'Business city is required'})
            .min(2, {message: 'City should be at least 2 characters'}),

        businessTaxIdNumber: zod.string().optional(),
        cacDocumentUrl: zod.string().optional(),
        legalBusinessName: zod.string().optional(),
        businessRegistrationNumber: zod.string().optional(),
    }).superRefine((data, ctx) => {
        if (data.businessType === 'registered') {
            if (!data.legalBusinessName || data.legalBusinessName.trim().length < 1) {
                ctx.addIssue({
                    path: ['legalBusinessName'],
                    message: 'Please enter a legal business name',
                    code: zod.ZodIssueCode.custom,
                })
            }

            if (!data.businessRegistrationNumber || data.businessRegistrationNumber.trim().length < 1) {
                ctx.addIssue({
                    path: ['businessRegistrationNumber'],
                    message: 'Please enter registration number',
                    code: zod.ZodIssueCode.custom,
                })
            }

            if (!data.businessTaxIdNumber || data.businessTaxIdNumber.trim().length < 1) {
                ctx.addIssue({
                    path: ['businessTaxIdNumber'],
                    message: 'Please enter tax ID number',
                    code: zod.ZodIssueCode.custom,
                })
            }

            if (!data.cacDocumentUrl || data.cacDocumentUrl.trim().length < 1) {
                ctx.addIssue({
                    path: ['cacDocumentUrl'],
                    message: 'Please enter CAC document URL',
                    code: zod.ZodIssueCode.custom,
                })
            }
        }
    })
)


export const complianceContactFormSchema = toTypedSchema(
    zod.object({

        businessCountry: zod.string()
            .min(1, {message: 'Country is required'})
            .min(2, {message: 'Country should be at least 2 characters'}),

        businessPrimaryPhoneNumber: zod.string()
            .min(1, {message: 'Primary phone number is required'})
            .regex(/^\+?\d{1,15}$/, {message: 'Primary phone number must be valid (e.g., +2348000000000)'}),

        businessSecondaryPhoneNumber: zod.string()
            .min(1, {message: 'Secondary phone number is required'})
            .regex(/^\+?\d{1,15}$/, {message: 'Secondary phone number must be valid (e.g., +2348000000000)'}),

        businessSupportEmailAddress: zod.string()
            .min(1, {message: 'Support email address is required'})
            .email({message: 'Support email must be a valid email address'}),

        businessGeneralEmailAddress: zod.string()
            .min(1, {message: 'General email address is required'})
            .email({message: 'General email must be a valid email address'}),
    })
)

export const complianceAccountFormSchema = toTypedSchema(
    zod.object({
        accountNumber: zod.string()
            .min(10, {message: 'Account number must be 10 digits'})
            .max(10, {message: 'Account number must be 10 digits'})
            .regex(/^\d+$/, {message: 'Account number must be numeric'}),
        bankCode: zod.string()
            .min(1, {message: 'Please select a bank'}),
        gateway: zod.string()
            .min(1, {message: 'Gateway is required'}),
        accountName: zod.string()
            .min(1, {message: 'Account name is required'}),
    })
)

export const complianceOwnerFormSchema = toTypedSchema(
    zod.object({
        fullName: zod.string()
            .min(1, {message: 'Full name is required'})
            .min(2, {message: 'Full name must be at least 2 characters'}),

        phoneNumber: zod.string()
            .min(1, {message: 'Phone number is required'})
            .regex(/^\+?[1-9]\d{9,14}$/, {message: 'Phone number must include country code (e.g. 2348012345678)'}),

        address: zod.string()
            .min(1, {message: 'Address is required'})
            .min(5, {message: 'Address must be at least 5 characters'}),

        idNumber: zod.string().optional(),

        dateOfBirth: zod.string()
            .regex(/^\d{4}-\d{2}-\d{2}$/, {message: 'Date of birth must be in YYYY-MM-DD format'})
            .optional()
            .or(zod.literal('')),

        nationality: zod.string().optional(),

        idType: zod.string().optional(),

        idDocumentUrl: zod.string().optional(),

        profileUrl: zod.string().optional(),

        proofOfAddress: zod.string().optional(),
    })
)

const optionalTrimmed = (maxLength?: number, maxMessage?: string) =>
    zod.preprocess(
        (val) => {
            if (val === null || val === undefined) return undefined;
            const trimmed = String(val).trim();
            return trimmed === '' ? undefined : trimmed;
        },
        maxLength
            ? zod.string().max(maxLength, { message: maxMessage || `Cannot exceed ${maxLength} characters` }).optional()
            : zod.string().optional()
    );

export const staffComplianceProfileStepSchema = zod
    .object({
        businessTradingName: zod.string()
            .trim()
            .min(1, { message: 'Business trading name is required.' })
            .max(255, { message: 'Business trading name cannot exceed 255 characters.' }),
        businessType: zod.enum(['starter', 'registered'], {
            errorMap: () => ({ message: 'Please select a business type.' }),
        }),
        businessRegistrationNumber: optionalTrimmed(100, 'Registration number cannot exceed 100 characters.'),
        businessTaxIdNumber: optionalTrimmed(100, 'Tax Identification Number cannot exceed 100 characters.'),
        industry: optionalTrimmed(255, 'Industry sector cannot exceed 255 characters.'),
        businessExpectedMonthlyIncome: optionalTrimmed(100, 'Expected monthly income cannot exceed 100 characters.'),
        staffSize: optionalTrimmed(50),
        website: optionalTrimmed(500, 'Website cannot exceed 500 characters.'),
        businessDescription: zod.preprocess(
            (val) => {
                if (val === null || val === undefined) return undefined;
                const trimmed = String(val).trim();
                return trimmed === '' ? undefined : trimmed;
            },
            zod.string()
                .min(10, { message: 'Business description must be at least 10 characters.' })
                .max(1000, { message: 'Business description cannot exceed 1000 characters.' })
                .optional()
        ),
        businessState: optionalTrimmed(100),
        businessCountry: optionalTrimmed(100),
        businessCity: optionalTrimmed(100),
        businessAddress: optionalTrimmed(500),
        cacDocumentFileId: optionalTrimmed(255),
        hasExistingCacDocument: zod.boolean().optional(),
    })
    .superRefine((data, ctx) => {
        if (data.businessType === 'registered') {
            if (!data.businessRegistrationNumber) {
                ctx.addIssue({
                    code: zod.ZodIssueCode.custom,
                    path: ['businessRegistrationNumber'],
                    message: 'Registration number (RC/BN) is required for registered businesses.',
                });
            }
            if (!data.businessTaxIdNumber) {
                ctx.addIssue({
                    code: zod.ZodIssueCode.custom,
                    path: ['businessTaxIdNumber'],
                    message: 'Tax Identification Number (TIN) is required for registered businesses.',
                });
            }
            if (!data.cacDocumentFileId && !data.hasExistingCacDocument) {
                ctx.addIssue({
                    code: zod.ZodIssueCode.custom,
                    path: ['cacDocumentFileId'],
                    message: 'CAC registration document is required for registered businesses.',
                });
            }
        }
    });

export const staffComplianceContactStepSchema = zod.object({
    businessPrimaryPhoneNumber: zod.string()
        .trim()
        .min(1, { message: 'Primary phone number is required.' })
        .max(20, { message: 'Primary phone number cannot exceed 20 characters.' }),
    businessSecondaryPhoneNumber: optionalTrimmed(20, 'Secondary phone number cannot exceed 20 characters.'),
    businessSupportEmailAddress: zod.preprocess(
        (val) => {
            if (val === null || val === undefined) return undefined;
            const trimmed = String(val).trim();
            return trimmed === '' ? undefined : trimmed;
        },
        zod.string()
            .email({ message: 'Please enter a valid support email address.' })
            .max(255, { message: 'Support email cannot exceed 255 characters.' })
            .optional()
    ),
    businessGeneralEmailAddress: zod.preprocess(
        (val) => {
            if (val === null || val === undefined) return undefined;
            const trimmed = String(val).trim();
            return trimmed === '' ? undefined : trimmed;
        },
        zod.string()
            .email({ message: 'Please enter a valid general email address.' })
            .max(255, { message: 'General email cannot exceed 255 characters.' })
            .optional()
    ),
    businessCountry: optionalTrimmed(100, 'Country cannot exceed 100 characters.'),
    businessState: optionalTrimmed(100, 'State cannot exceed 100 characters.'),
    businessCity: optionalTrimmed(100, 'City cannot exceed 100 characters.'),
    businessAddress: optionalTrimmed(500, 'Business address cannot exceed 500 characters.'),
});

export const staffComplianceKycStepSchema = zod.object({
    fullName: optionalTrimmed(255),
    firstName: zod.string()
        .trim()
        .min(1, { message: 'First name is required.' })
        .min(2, { message: 'First name must be at least 2 characters.' }),
    lastName: zod.string()
        .trim()
        .min(1, { message: 'Last name is required.' })
        .min(2, { message: 'Last name must be at least 2 characters.' }),
    phoneNumber: zod.string()
        .trim()
        .min(1, { message: 'Owner phone number is required.' })
        .regex(/^\+?[1-9]\d{9,14}$/, {
            message: 'Phone number must include country code (e.g. +2348012345678).',
        }),
    address: zod.string()
        .trim()
        .min(1, { message: 'Residential address is required.' })
        .min(5, { message: 'Residential address must be at least 5 characters.' }),
    dateOfBirth: zod.preprocess(
        (val) => {
            if (val === null || val === undefined) return undefined;
            const trimmed = String(val).trim();
            return trimmed === '' ? undefined : trimmed;
        },
        zod.string()
            .regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date of birth must be in YYYY-MM-DD format.' })
            .optional()
    ),
    nationality: optionalTrimmed(100),
    idType: optionalTrimmed(100),
    idNumber: optionalTrimmed(100),
    idDocumentFileId: optionalTrimmed(255),
    profileFileId: optionalTrimmed(255),
    proofOfAddressFileId: optionalTrimmed(255),
});

export const staffCompliancePayloadSchema = zod.object({
    businessProfile: staffComplianceProfileStepSchema.transform(({ hasExistingCacDocument: _unused, ...rest }) => rest),
    businessContact: staffComplianceContactStepSchema.transform(({ businessState: _unused, ...rest }) => rest),
    ownerKyc: staffComplianceKycStepSchema.transform((data) => ({
        ...data,
        fullName: data.fullName || `${data.firstName} ${data.lastName}`.trim(),
    })),
});

export type StaffComplianceStepId = 'profile' | 'contact' | 'kyc';

const stepSchemaById: Record<StaffComplianceStepId, zod.ZodTypeAny> = {
    profile: staffComplianceProfileStepSchema,
    contact: staffComplianceContactStepSchema,
    kyc: staffComplianceKycStepSchema,
};

export function validateStaffComplianceStep(
    stepId: StaffComplianceStepId,
    data: Record<string, unknown>
): { success: boolean; errors: Record<string, string> } {
    const result = stepSchemaById[stepId].safeParse(data);
    if (result.success) {
        return { success: true, errors: {} };
    }
    const errors: Record<string, string> = {};
    for (const issue of result.error.issues) {
        const key = String(issue.path[0] || '_form');
        if (!errors[key]) {
            errors[key] = issue.message;
        }
    }
    return { success: false, errors };
}
