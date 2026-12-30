import { describe, expect, it } from 'vitest'
import { addPayments, cleanBook, emptyBook, removeUnit, saveReadings, type Payment } from './book'
import { createBackup, paymentsCsv, readBackup } from './files'
import { ksh, parseMoney } from './money'
import { parsePhone, readDigits } from './phone'
import { defaultSettings } from './settings'
import { book, tenancy } from '../test/testBook'

const payment: Payment = { id: 'p', tenancyId: 't1', amount: 100, day: '2026-01-02', method: 'mpesa', code: 'QAR7A1B2C3' }

it('adds each M-PESA code once', () => {
  const once = addPayments(book(), [payment])
  expect(addPayments(once, [{ ...payment, id: 'q' }]).payments).toHaveLength(1)
})

it('turns meter readings into bills, and corrects the next bill too', () => {
  const january = saveReadings(book(), '2026-01', { u1: 100 }, 150_00)
  expect(january.charges).toEqual([])
  const march = saveReadings(january, '2026-03', { u1: 112 }, 150_00)
  expect(march.charges).toMatchObject([{ month: '2026-03', amount: 1_800_00, note: '100 to 112', tenancyId: 't1' }])
  const february = saveReadings(march, '2026-02', { u1: 105 }, 100_00)
  expect(february.charges.map(({ month, amount }) => [month, amount])).toEqual([['2026-02', 500_00], ['2026-03', 1_050_00]])
  expect(saveReadings(february, '2026-03', { u1: 105 }, 150_00).charges).toHaveLength(1)
})

it('removes a unit with everything under it', () => {
  const full = saveReadings(addPayments(book(), [payment]), '2026-01', { u1: 5 }, 1)
  expect(removeUnit(full, 'u1')).toEqual({ ...emptyBook, units: [book().units[1]] })
})

describe('saved data', () => {
  it('survives a round trip', () => {
    const data = addPayments(saveReadings(book({ tenancies: [tenancy({ opening: -5, deposit: 9, lastMonth: '2026-04' })] }), '2026-01', { u1: 5 }, 1), [payment])
    expect(readBackup(createBackup({ book: data, settings: defaultSettings }, new Date()))).toEqual({ book: data, settings: defaultSettings })
  })
  it('drops broken parts and keeps the rest', () => {
    const broken = { ...book(), payments: [payment, { ...payment, day: '2026-02-31' }, { ...payment, tenancyId: 'gone' }, 7], charges: 'no' }
    expect(cleanBook(broken)).toEqual(book({ payments: [payment] }))
    expect(cleanBook('nonsense')).toEqual(emptyBook)
    expect(readBackup('{"app":"lugha","kind":"backup"}')).toBeUndefined()
  })
  it('writes a safe spreadsheet', () => {
    const data = addPayments(book({ tenancies: [tenancy({ name: '=1+1, "x"' })] }), [payment])
    expect(paymentsCsv(data, '2026-01-10').split('\r\n')[1]).toBe('2026-01-02,Baraka Flats,A1,"\'=1+1, ""x""",1,1,mpesa,QAR7A1B2C3,')
  })
})

it('reads and shows money', () => {
  expect(['12,500', 'KSh 12500.50', '0', '-5', 'x', '1.234'].map(parseMoney)).toEqual([12_500_00, 12_500_50, 0, undefined, undefined, undefined])
  expect([ksh(12_500_00), ksh(-50), ksh(0)]).toEqual(['KSh 12,500', '−KSh 0.50', 'KSh 0'])
})

it('reads phone numbers', () => {
  expect(['0722 111 222', '+254 722 111222', '722111222', '0112345678', '020123456', '12'].map(parsePhone)).toEqual([
    '254722111222', '254722111222', '254722111222', '254112345678', undefined, undefined,
  ])
  expect(readDigits('0722***000')).toEqual({ lead: '254722', tail: '000' })
  expect(readDigits('072*****0')).toBeUndefined()
})
