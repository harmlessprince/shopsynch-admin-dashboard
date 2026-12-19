import test from 'node:test'
import assert from 'node:assert/strict'
import { buildCreateDemoAccountPayload } from '../../schemas/createDemoAccount.schema.ts'

const baseForm = {
  registrationType: 'REGISTERED',
  demoMode: 'RETAIL',
  ownerName: 'Demo Owner',
  ownerEmail: 'demo-owner@yopmail.com',
  businessName: 'Demo Shop',
  password: 'a-password',
  planCode: 'growth',
  durationChoice: '90',
  customDays: 14,
  emailVerified: true,
  requirePasswordReset: false,
  addPlaceholderBankAccount: false,
  complianceStage: 'NONE',
}

test('a preset duration becomes subscriptionDurationDays with the plan', () => {
  const { success, payload } = buildCreateDemoAccountPayload(baseForm)
  assert.equal(success, true)
  assert.equal(payload.subscriptionDurationDays, 90)
  assert.equal(payload.planCode, 'growth')
  assert.equal(payload.lifetimeSubscription, false)
})

test('custom duration uses the typed number of days', () => {
  const { payload } = buildCreateDemoAccountPayload({ ...baseForm, durationChoice: 'custom', customDays: 14 })
  assert.equal(payload.subscriptionDurationDays, 14)
})

test('lifetime needs no plan or days and sends neither', () => {
  const { success, payload } = buildCreateDemoAccountPayload({ ...baseForm, durationChoice: 'lifetime', planCode: '' })
  assert.equal(success, true)
  assert.equal(payload.lifetimeSubscription, true)
  assert.equal(payload.planCode, undefined)
  assert.equal(payload.subscriptionDurationDays, undefined)
})

test('a fixed duration without a plan is rejected with a message', () => {
  const result = buildCreateDemoAccountPayload({ ...baseForm, planCode: '' })
  assert.equal(result.success, false)
  assert.equal(result.error, 'Select a plan')
})

test('a custom duration below one day is rejected', () => {
  const result = buildCreateDemoAccountPayload({ ...baseForm, durationChoice: 'custom', customDays: 0 })
  assert.equal(result.success, false)
})

test('an invalid email is rejected and a blank password is dropped', () => {
  assert.equal(buildCreateDemoAccountPayload({ ...baseForm, ownerEmail: 'nope' }).success, false)
  const { payload } = buildCreateDemoAccountPayload({ ...baseForm, password: '' })
  assert.equal(payload.password, undefined)
})
