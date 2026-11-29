import { z } from 'zod';

const reasonField = z
  .string({ required_error: 'A reason is required.' })
  .trim()
  .min(1, 'A reason is required.')
  .max(500, 'The reason must be 500 characters or fewer.');

const followingBase = z.object({
  planId: z.string({ required_error: 'Plan is required' }).min(1, 'Plan is required'),
  tenantIds: z.array(z.string()).optional(),
  onlyPriceLocked: z.boolean(),
  following: z.boolean(),
});

export const entitlementsFollowingPreviewSchema = followingBase;

export const entitlementsFollowingConfirmSchema = followingBase.extend({ reason: reasonField });
