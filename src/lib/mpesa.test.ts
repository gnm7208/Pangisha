import { describe, expect, it } from 'vitest'
import { readMpesa } from './mpesa'

const full =
  'QAR7A1B2C3 Confirmed. You have received Ksh10,000.00 from GRACE WANJIRU 254712345671 on 3/8/26 at 9:15 AM. New M-PESA balance is Ksh18,450.00.'
const hidden =
  'TCO7A1B2C3 Confirmed.You have received Ksh500.50 from JOHN KAMAU 0722***000 on 24/3/26 at 2:30 PM New M-PESA balance is Ksh1.00.'
const paybill =
  'RJ45D4E5F6 Confirmed. Ksh8,000.00 received from ANN OTIENO 0722111222 on 4/8/26 at 10:00 AM. Account Number A 2. New Utility balance is Ksh1.00.'

describe('readMpesa', () => {
  it('reads a full number', () => {
    expect(readMpesa(full).messages).toEqual([
      { code: 'QAR7A1B2C3', amount: 10_000_00, day: '2026-08-03', sender: 'Grace Wanjiru', phone: { lead: '254712345671', tail: '' } },
    ])
  })
  it('reads a number with its middle hidden', () => {
    expect(readMpesa(hidden).messages[0]).toMatchObject({ amount: 500_50, sender: 'John Kamau', phone: { lead: '254722', tail: '000' } })
  })
  it('reads the account typed for a Paybill', () => {
    expect(readMpesa(paybill).messages[0]).toMatchObject({ amount: 8_000_00, account: 'A 2', sender: 'Ann Otieno' })
  })
  it('reads a sender with no number at all', () => {
    const [message] = readMpesa(hidden.replace(' 0722***000', '')).messages
    expect(message.sender).toBe('John Kamau')
    expect(message.phone).toBeUndefined()
  })
  it('reads many messages, on one line or broken over several, and keeps each code once', () => {
    const wrapped = full.replace('from GRACE', 'from\nGRACE')
    expect(readMpesa(`${wrapped} ${hidden}\n\n${paybill}\n${hidden}`).messages.map((m) => m.code)).toEqual([
      'QAR7A1B2C3', 'TCO7A1B2C3', 'RJ45D4E5F6',
    ])
  })
  it('ignores money going out and ordinary text', () => {
    const sent = 'QAR7A1B2C9 Confirmed. Ksh500.00 sent to JANE DOE 0722000000 on 3/8/26 at 9:15 AM. New M-PESA balance is Ksh1.00.'
    expect(readMpesa(`Hi, rent is coming. ${sent}`)).toEqual({ messages: [], unread: [] })
  })
  it('shows a payment it cannot read instead of dropping it', () => {
    const odd = 'QAR7A1B2C8 Confirmed. You have received Ksh500.00 from JANE DOE on 31/2/26 at 9:15 AM.'
    expect(readMpesa(odd)).toEqual({ messages: [], unread: [odd] })
  })
})
