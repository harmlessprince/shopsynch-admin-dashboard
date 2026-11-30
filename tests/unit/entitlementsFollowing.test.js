import test from 'node:test'
import assert from 'node:assert/strict'
import {
  entitlementsFollowingPreviewSchema,
  entitlementsFollowingConfirmSchema,
} from '../../schemas/entitlementsFollowing.schema.ts'

const choice = { planId: 'plan-1', onlyPriceLocked: true, following: true }

test('a dry run needs a plan but not a reason', () => {
  assert.equal(entitlementsFollowingPreviewSchema.safeParse(choice).success, true)
  assert.equal(entitlementsFollowingPreviewSchema.safeParse({ ...choice, planId: '' }).success, false)
})

test('confirming needs a reason, trimmed and at most 500 characters', () => {
  assert.equal(entitlementsFollowingConfirmSchema.safeParse(choice).success, false)
  assert.equal(entitlementsFollowingConfirmSchema.safeParse({ ...choice, reason: '   ' }).success, false)
  assert.equal(entitlementsFollowingConfirmSchema.safeParse({ ...choice, reason: 'x'.repeat(501) }).success, false)
  const parsed = entitlementsFollowingConfirmSchema.parse({ ...choice, reason: '  Booking resources limit  ' })
  assert.equal(parsed.reason, 'Booking resources limit')
})

test('the parsed value keeps the direction and the merchant list that were chosen', () => {
  const parsed = entitlementsFollowingConfirmSchema.parse({ ...choice, following: false, tenantIds: ['a', 'b'], reason: 'r' })
  assert.equal(parsed.following, false)
  assert.deepEqual(parsed.tenantIds, ['a', 'b'])
})
