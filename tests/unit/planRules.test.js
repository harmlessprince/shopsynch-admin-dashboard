import test from 'node:test'
import assert from 'node:assert/strict'
import { buildRules, splitRuleErrors, describeRule, otherCodes, changeSummary, apiPolicyFields, isNewRule, addableUsageKeys, buildUsageLimits } from '../../utils/planRules.js'
import { planVersionDraftSchema } from '../../schemas/planVersion.schema.ts'

const catalogue = [
  { code: 'pos_access', kind: 'feature', label: 'POS' },
  { code: 'telegram_shopping_assistant', kind: 'feature', label: 'Telegram' },
  { code: 'staff_limit', kind: 'limit', label: 'Staff' },
  { code: 'invoices_monthly_limit', kind: 'limit', label: 'Invoices' },
  { code: 'dashboard_area_orders', kind: 'area', label: 'Orders', allowedValues: ['none', 'view', 'manage'] },
]
const source = { pos_access: true, staff_limit: 5, dashboard_area_orders: 'view', legacy_flag: 'yes', future_rule: 7, weird: { a: 1 } }

test('no edits writes the source back exactly, with no new keys', () => {
  const { values, errors, changes } = buildRules(source, catalogue, {})
  assert.deepEqual(values, source)
  assert.deepEqual(errors, {})
  assert.equal(changes.length, 0)
  assert.equal(changeSummary(changes), 'No changes')
})

test('a new feature switched on is added; switching back to its default is no edit', () => {
  const on = buildRules(source, catalogue, { telegram_shopping_assistant: true })
  assert.equal(on.values.telegram_shopping_assistant, true)
  assert.deepEqual(on.changes, [{ code: 'telegram_shopping_assistant', type: 'added' }])
  const off = buildRules(source, catalogue, { telegram_shopping_assistant: false })
  assert.equal('telegram_shopping_assistant' in off.values, false)
  assert.equal(off.changes.length, 0)
})

test('limit: 0 is a real value, empty removes, invalid is refused', () => {
  assert.equal(buildRules(source, catalogue, { staff_limit: '0' }).values.staff_limit, 0)
  assert.equal(buildRules(source, catalogue, { invoices_monthly_limit: '0' }).values.invoices_monthly_limit, 0)
  const cleared = buildRules(source, catalogue, { staff_limit: '' })
  assert.equal('staff_limit' in cleared.values, false)
  assert.deepEqual(cleared.changes, [{ code: 'staff_limit', type: 'removed' }])
  for (const bad of ['-1', '1.5', 'abc']) {
    const r = buildRules(source, catalogue, { staff_limit: bad })
    assert.ok(r.errors.staff_limit, bad)
    assert.equal(r.values.staff_limit, 5)
  }
})

test('typed values: Number for limits, string for areas, boolean for features', () => {
  const { values } = buildRules(source, catalogue, { staff_limit: '12', dashboard_area_orders: 'manage', pos_access: false })
  assert.strictEqual(values.staff_limit, 12)
  assert.strictEqual(values.dashboard_area_orders, 'manage')
  assert.strictEqual(values.pos_access, false)
})

test('area outside the allowed values is refused', () => {
  assert.ok(buildRules(source, catalogue, { dashboard_area_orders: 'admin' }).errors.dashboard_area_orders)
})

test('keys not in the catalogue are preserved and edited by runtime type', () => {
  assert.deepEqual(otherCodes(source, catalogue), ['legacy_flag', 'future_rule', 'weird'])
  const { values, errors } = buildRules(source, catalogue, { legacy_flag: 'no', future_rule: '9', weird: 'x' })
  assert.equal(values.legacy_flag, 'no')
  assert.strictEqual(values.future_rule, 9)
  assert.deepEqual(values.weird, { a: 1 })
  assert.ok(errors.weird)
  assert.ok(buildRules(source, catalogue, { future_rule: '' }).errors.future_rule)
})

test('an edit for an unknown key the source lacks is ignored', () => {
  assert.deepEqual(buildRules(source, catalogue, { nope: true }).values, source)
})

test('a numeric string kept as it was is not rewritten', () => {
  const s = { staff_limit: '5' }
  assert.strictEqual(buildRules(s, catalogue, { staff_limit: '5' }).values.staff_limit, '5')
})

test('isNewRule', () => {
  assert.equal(isNewRule(source, 'telegram_shopping_assistant'), true)
  assert.equal(isNewRule(source, 'pos_access'), false)
})

test('backend errors map to the matching control, the rest go to the summary', () => {
  const { byCode, rest } = splitRuleErrors(
    { 'limits.featureAccessRules.staff_limit': 'bad', 'featureAccessRules.zzz': 'unknown', 'limits.featureAccessRules': 'whole', other: 'x' },
    ['featureAccessRules', 'limits.featureAccessRules'],
    ['staff_limit'],
  )
  assert.deepEqual(byCode, { staff_limit: 'bad' })
  assert.equal(rest.length, 2)
})

test('describeRule is readable and falls back for unknown keys', () => {
  assert.equal(describeRule(catalogue[0], true), 'Yes')
  assert.equal(describeRule(catalogue[0], undefined), 'No')
  assert.equal(describeRule(catalogue[2], 0), '0')
  assert.equal(describeRule(catalogue[2], null), 'Unlimited')
  assert.equal(describeRule(catalogue[4], 'view'), 'View')
  assert.equal(describeRule(undefined, true), 'Yes')
  assert.equal(describeRule(undefined, 'abc'), 'abc')
})

test('api policy: flat fields, unknown keys kept, null kept when untouched, liveKeysAllowed default on', () => {
  const policy = { includedMonthlyCalls: 1000, overageBlockSizeCalls: null, liveKeysAllowed: null, enforcementMode: 'ALERT_ONLY', extra: 'keep' }
  assert.deepEqual(buildRules(policy, apiPolicyFields, {}).values, policy)
  const r = buildRules(policy, apiPolicyFields, { includedMonthlyCalls: '2000', liveKeysAllowed: false, enforcementMode: 'BLOCK' })
  assert.deepEqual(r.values, { ...policy, includedMonthlyCalls: 2000, liveKeysAllowed: false, enforcementMode: 'BLOCK' })
  assert.deepEqual(buildRules(policy, apiPolicyFields, { liveKeysAllowed: true }).changes, [])
})

test('draft schema keeps typed rules and unknown policy keys, and refuses a non-finite number', () => {
  const base = { planId: 'p1', changeNote: 'n', reason: 'r' }
  const ok = planVersionDraftSchema.parse({ ...base, limits: { featureAccessRules: { a: true, b: 0, c: 'x', d: { z: 1 } }, apiUsagePolicy: { includedMonthlyCalls: 1, extra: 'k' } } })
  assert.deepEqual(ok.limits.featureAccessRules, { a: true, b: 0, c: 'x', d: { z: 1 } })
  assert.equal(ok.limits.apiUsagePolicy.extra, 'k')
  assert.equal(planVersionDraftSchema.safeParse({ ...base, limits: { featureAccessRules: { a: NaN } } }).success, false)
})

test('output keys are always source keys plus catalogue codes (keys cannot be invented)', () => {
  const edits = { staff_limit: '1', telegram_shopping_assistant: true, made_up: 'x', legacy_flag: 'z' }
  const keys = Object.keys(buildRules(source, catalogue, edits).values)
  const allowed = new Set([...Object.keys(source), ...catalogue.map((d) => d.code)])
  assert.ok(keys.every((k) => allowed.has(k)))
  assert.equal(keys.includes('made_up'), false)
})

test('usage limits: picker lists known limit names not already on the version; free-text keys are dropped', () => {
  assert.deepEqual(addableUsageKeys(catalogue, ['staff_limit']).map((d) => d.code), ['invoices_monthly_limit'])
  assert.deepEqual(addableUsageKeys([], []), [])
  const rows = [{ key: 'staff_limit', value: '3' }, { key: 'invoices_monthly_limit', value: '9' }, { key: 'typed_by_hand', value: '1' }]
  const out = buildUsageLimits({ staff_limit: 5, old_key: 1 }, catalogue, rows, Number)
  assert.deepEqual(out, { staff_limit: 3, invoices_monthly_limit: 9 })
})
