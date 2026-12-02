import { z } from 'zod';

export const whatsappTemplateCategories = ['UTILITY', 'MARKETING', 'AUTHENTICATION'] as const;

const PLACEHOLDER = /\{\{(\d+)}}/g;

/** The distinct placeholder numbers in a template text, in the order they first appear: {{2}}, {{1}} gives [2, 1]. */
export const placeholderNumbers = (body: string): number[] => {
  const numbers: number[] = [];
  for (const match of (body || '').matchAll(PLACEHOLDER)) {
    const number = Number(match[1]);
    if (!numbers.includes(number)) numbers.push(number);
  }
  return numbers;
};

// Mirrors the API limits, so a mistake is shown beside its field before anything is sent. The API stays the authority.
export const createWhatsAppTemplateSchema = z
  .object({
    name: z
      .string({ required_error: 'The template name is required.' })
      .trim()
      .min(1, 'The template name is required.')
      .max(512, 'The template name can be at most 512 characters.')
      .regex(/^[a-z0-9_]+$/, 'Use lower case letters, digits and underscores only.'),
    category: z.enum(whatsappTemplateCategories, { errorMap: () => ({ message: 'Choose a category.' }) }),
    // Blank means the platform's template language, so it is left out of the request.
    language: z
      .string()
      .trim()
      .regex(/^([a-z]{2,3}(_[A-Z]{2})?)?$/, 'Use a language code like en or en_US.')
      .optional()
      .transform((value) => (value ? value : undefined)),
    body: z
      .string({ required_error: 'The template text is required.' })
      .trim()
      .min(1, 'The template text is required.')
      .max(1024, 'The template text can be at most 1024 characters.'),
    examples: z.array(z.string().trim()).default([]),
  })
  .superRefine((value, context) => {
    const numbers = placeholderNumbers(value.body);
    for (let expected = 1; expected <= numbers.length; expected += 1) {
      if (!numbers.includes(expected)) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: ['body'], message: 'Placeholders must be numbered {{1}}, {{2}} and so on, with none missing.' });
        return;
      }
    }
    if (numbers.length > 0 && (value.body.startsWith('{{') || value.body.endsWith('}}'))) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['body'], message: 'WhatsApp does not accept a placeholder at the very start or end of the text. Add words around it.' });
    }
    if (value.examples.length !== numbers.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['examples'],
        message: numbers.length === 0 ? 'This text has no placeholders, so it needs no examples.' : `Give one example for each of the ${numbers.length} placeholders.`,
      });
      return;
    }
    value.examples.forEach((example, index) => {
      if (!example) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: ['examples', index], message: 'Give an example.' });
      }
    });
  });
