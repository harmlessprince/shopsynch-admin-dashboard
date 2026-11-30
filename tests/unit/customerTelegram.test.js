import test from 'node:test'
import assert from 'node:assert/strict'
import { validateCustomerTelegramWebhookUrl as check } from '../../utils/telegram.js'

test('customer bot URL: blank is allowed (server falls back to its default)', () => {
  assert.strictEqual(check(''), null)
  assert.strictEqual(check('   '), null)
  assert.strictEqual(check(undefined), null)
})

test('customer bot URL: https is required', () => {
  assert.strictEqual(check('http://api.example.com/v1/webhooks/telegram/customer/shared'), 'The URL must start with https://')
  assert.strictEqual(check('https://'), 'Please enter a valid URL.')
})

test('customer bot URL: must end with the customer path', () => {
  const message = 'The URL must end with /v1/webhooks/telegram/customer/shared'
  assert.strictEqual(check('https://api.example.com/v1/webhooks/telegram'), message)
  assert.strictEqual(check('https://api.example.com/v1/webhooks/telegram/customer/shared/x'), message)
})

test('customer bot URL: accepts a valid URL, with surrounding spaces', () => {
  assert.strictEqual(check('https://api.example.com/v1/webhooks/telegram/customer/shared'), null)
  assert.strictEqual(check(' https://gw.example.com/v1/webhooks/telegram/customer/shared '), null)
})
