import type { Payment, Tenancy, Unit } from './book'
import { dayName } from './dates'
import type { Account } from './ledger'
import { ksh } from './money'
import type { Language, Settings } from './settings'

const firstName = (name: string) => name.trim().split(/\s+/)[0]

const bills = (account: Account, language: Language) => {
  const open = account.bills.filter((bill) => bill.left > 0)
  // A short list helps someone check the total. A long one does not fit in a text.
  if (open.length < 2 || open.length > 5) return ''
  const label = (text: string) =>
    language === 'sw' ? text.replace(/^Rent/, 'Kodi').replace(/^Water/, 'Maji').replace('Owed from before', 'Deni la awali') : text
  return `\n${open.map((bill) => `${label(bill.label)}: ${ksh(bill.left)}`).join('\n')}`
}

export function reminder(tenancy: Tenancy, unit: Unit, account: Account, settings: Settings): string {
  const name = firstName(tenancy.name)
  const owed = ksh(account.balance)
  const pay = settings.payTo.trim()
  return settings.language === 'sw'
    ? `Habari ${name}, salio la nyumba ${unit.name} ni ${owed}.${bills(account, 'sw')}${pay ? `\nLipa kupitia: ${pay}` : ''}\nAsante.`
    : `Hello ${name}, the balance for ${unit.name} is ${owed}.${bills(account, 'en')}${pay ? `\nPay to: ${pay}` : ''}\nThank you.`
}

export function receipt(tenancy: Tenancy, unit: Unit, account: Account, payment: Payment, language: Language): string {
  const name = firstName(tenancy.name)
  const paid = ksh(payment.amount)
  const code = payment.code ? ` (${payment.code})` : ''
  const { balance } = account
  if (language === 'sw') {
    const left = balance > 0 ? `Salio: ${ksh(balance)}.` : balance < 0 ? `Umelipa zaidi ${ksh(-balance)}.` : 'Huna deni.'
    return `Habari ${name}, nimepokea ${paid} ya nyumba ${unit.name} tarehe ${dayName(payment.day)}${code}. ${left} Asante.`
  }
  const left = balance > 0 ? `Balance: ${ksh(balance)}.` : balance < 0 ? `Paid ahead: ${ksh(-balance)}.` : 'Nothing is owed.'
  return `Hello ${name}, I have received ${paid} for ${unit.name} on ${dayName(payment.day)}${code}. ${left} Thank you.`
}

/** Both open the phone's own app with the text filled in. Nothing is sent until the landlord sends it. */
export const whatsAppLink = (phone: string, text: string): string =>
  `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
export const smsLink = (phone: string, text: string): string => `sms:+${phone}?body=${encodeURIComponent(text)}`
