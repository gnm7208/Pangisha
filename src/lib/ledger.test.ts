import { describe, expect, it } from 'vitest'
import { changeRent, moveOut, type Charge, type Payment } from './book'
import { accountOf, reportFor } from './ledger'
import { taxOn } from './tax'
import { book, tenancy } from '../test/testBook'

const pay = (id: string, amount: number, day: string): Payment => ({ id, tenancyId: 't1', amount, day, method: 'cash' })
const water: Charge = { id: 'c', tenancyId: 't1', month: '2026-01', kind: 'water', amount: 500_00, note: '' }

describe('accountOf', () => {
  it('bills rent for every month started', () => {
    const account = accountOf(book(), tenancy(), '2026-03-01', 5)
    expect(account.balance).toBe(30_000_00)
    expect(account.since).toBe('2026-01')
    expect(account.state).toBe('late')
  })
  it('is due, not late, until the due day passes', () => {
    const paid = book({ payments: [pay('a', 20_000_00, '2026-02-03')] })
    expect(accountOf(paid, tenancy(), '2026-03-05', 5).state).toBe('due')
    expect(accountOf(paid, tenancy(), '2026-03-06', 5).state).toBe('late')
  })
  it('settles the oldest bill first and counts what went to rent', () => {
    const data = book({ charges: [water], payments: [pay('a', 10_200_00, '2026-01-04'), pay('b', 1_000_00, '2026-02-04')] })
    const account = accountOf(data, tenancy(), '2026-02-10', 5)
    expect(account.bills.map((bill) => bill.left)).toEqual([0, 0, 9_300_00])
    expect([...account.rentPaid]).toEqual([['a', 10_000_00], ['b', 700_00]])
  })
  it('keeps money paid ahead', () => {
    const account = accountOf(book({ payments: [pay('a', 25_000_00, '2026-01-02')] }), tenancy(), '2026-01-10', 5)
    expect(account).toMatchObject({ balance: -15_000_00, state: 'paid', since: undefined })
    expect(account.rentPaid.get('a')).toBe(25_000_00)
  })
  it('starts from what was owed or paid ahead before the book', () => {
    expect(accountOf(book(), tenancy({ opening: 3_000_00 }), '2026-01-02', 5)).toMatchObject({ balance: 13_000_00, state: 'late' })
    expect(accountOf(book(), tenancy({ opening: -4_000_00 }), '2026-01-02', 5)).toMatchObject({ balance: 6_000_00, state: 'due' })
  })
  it('stops billing after the last month', () => {
    expect(accountOf(book(), moveOut(tenancy(), '2026-02'), '2026-06-10', 5).balance).toBe(20_000_00)
  })
  it('keeps the old rent for the months before a change', () => {
    const raised = changeRent(tenancy(), '2026-03', 12_000_00)
    expect(accountOf(book(), raised, '2026-04-01', 5).bills.map((bill) => bill.amount)).toEqual([10_000_00, 10_000_00, 12_000_00, 12_000_00])
    expect(changeRent(raised, '2026-03', 10_000_00).rents).toEqual(tenancy().rents)
  })
  it('bills nothing before the tenant moves in', () => {
    expect(accountOf(book(), tenancy({ firstMonth: '2026-05' }), '2026-03-10', 5)).toMatchObject({ balance: 0, state: 'paid' })
  })
})

it('reports money by the month it arrived, apart from water', () => {
  const data = book({ charges: [water], payments: [pay('a', 5_000_00, '2026-01-04'), pay('b', 6_000_00, '2026-02-04')] })
  const report = reportFor(data, ['2026-01', '2026-02'], '2026-02-10')
  expect(report.get('2026-01')).toEqual({ billed: 10_500_00, received: 5_000_00, rentReceived: 5_000_00 })
  expect(report.get('2026-02')).toEqual({ billed: 10_000_00, received: 6_000_00, rentReceived: 5_500_00 })
  expect(taxOn(10_000_00)).toEqual({ tax: 750_00, levy: 150_00 })
})
