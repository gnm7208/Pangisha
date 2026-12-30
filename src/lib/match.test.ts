import { describe, expect, it } from 'vitest'
import { learnPayer, matchMessage } from './match'
import type { MpesaMessage } from './mpesa'
import { book, tenancy } from '../test/testBook'

const message = (change: Partial<MpesaMessage> = {}): MpesaMessage => ({
  code: 'QAR7A1B2C3', amount: 1, day: '2026-08-03', sender: 'Grace Wanjiru', ...change,
})
const hidden = { lead: '254712', tail: '671' }

describe('matchMessage', () => {
  it('trusts a full number, whatever the name', () => {
    expect(matchMessage(book(), message({ sender: 'X Y', phone: { lead: '254712345671', tail: '' } }))).toEqual({ tenancyId: 't1', reason: 'phone' })
  })
  it('needs a name to agree when digits are hidden', () => {
    expect(matchMessage(book(), message({ phone: hidden }))?.reason).toBe('hidden-phone')
    expect(matchMessage(book(), message({ phone: hidden, sender: 'Peter Otieno' }))).toBeUndefined()
  })
  it('does not go by name when the numbers disagree', () => {
    expect(matchMessage(book(), message({ phone: { lead: '254799', tail: '000' } }))).toBeUndefined()
  })
  it('suggests by name when there is no number', () => {
    expect(matchMessage(book(), message())?.reason).toBe('name')
    expect(matchMessage(book(), message({ sender: 'Grace Achieng' }))).toBeUndefined()
  })
  it('uses the account number to choose between two units of one tenant', () => {
    const two = book({ tenancies: [tenancy(), tenancy({ id: 't2', unitId: 'u2' })] })
    expect(matchMessage(two, message({ phone: hidden }))).toBeUndefined()
    expect(matchMessage(two, message({ phone: hidden, account: 'a 2' }))).toEqual({ tenancyId: 't2', reason: 'account' })
  })
  it('prefers the person living there now', () => {
    const moved = book({ tenancies: [tenancy({ id: 'old', lastMonth: '2026-02' }), tenancy()] })
    expect(matchMessage(moved, message({ phone: hidden }))?.tenancyId).toBe('t1')
  })
})

describe('learnPayer', () => {
  const spouse = message({ sender: 'Peter Otieno', phone: { lead: '254733', tail: '999' } })
  it('finds someone who paid for a tenant before', () => {
    const learned = learnPayer(tenancy(), spouse)
    expect(matchMessage(book({ tenancies: [learned] }), spouse)?.reason).toBe('payer')
    expect(learnPayer(learned, spouse)).toBe(learned)
  })
  it('has nothing to learn from the tenant', () => {
    expect(learnPayer(tenancy(), message({ phone: hidden })).payers).toEqual([])
  })
})
