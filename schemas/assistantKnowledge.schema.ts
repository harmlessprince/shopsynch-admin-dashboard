import * as zod from 'zod';

/** What the re-embed request sends. The backend reads only this one flag. */
export const reembedKnowledgePayloadSchema = zod.object({
    rebuildIndex: zod.boolean(),
});

export type ReembedKnowledgePayload = zod.infer<typeof reembedKnowledgePayloadSchema>;
