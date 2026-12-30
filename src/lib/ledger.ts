import { rentIn, type Book, type Payment, type Tenancy } from './book'
import { monthName, monthOf, monthsBetween } from './dates'

export interface Bill {
  month: string
  kind: 'opening' | 'rent' | 'water' | 'other'
  label: string
  amount: number
  /** Only charges have one. Rent is worked out, not stored. */
  chargeId?: string
}

/** Everything billed so far, oldest first. A month's rent comes before its other charges. */
export function billsOf(book: Book, tenancy: Tenancy, thisMonth: string): Bill[] {
  const last = tenancy.lastMonth && tenancy.lastMonth < thisMonth ? tenancy.lastMonth : thisMonth
  const charges = book.charges.filter((charge) => charge.tenancyId === tenancy.id && charge.month <= thisMonth)
  const months = new Set([...monthsBetween(tenancy.firstMonth, last), ...charges.map((charge) => charge.month)])
  const bills: Bill[] = tenancy.opening > 0
    ? [{ month: tenancy.firstMonth, kind: 'opening', label: 'Owed from before', amount: tenancy.opening }]
    : []
  for (const month of [...months].sort()) {
    if (month >= tenancy.firstMonth && month <= last) {
      bills.push({ month, kind: 'rent', label: `Rent, ${monthName(month)}`, amount: rentIn(tenancy, month) })
    }
    for (const charge of charges.filter((item) => item.month === month)) {
      bills.push({
        month,
        kind: charge.kind,
        label: charge.kind === 'water' ? `Water, ${monthName(month)}` : charge.note || 'Other charge',
        amount: charge.amount,
        chargeId: charge.id,
      })
    }
  }
  return bills
}

export const paymentsOf = (book: Book, tenancyId: string): Payment[] =>
  book.payments.filter((payment) => payment.tenancyId === tenancyId).sort((a, b) => a.day.localeCompare(b.day))

export type State = 'paid' | 'due' | 'late'
export const STATE_NAME: Record<State, string> = { paid: 'Paid', due: 'Due', late: 'Late' }

export interface Account {
  bills: (Bill & { left: number })[]
  payments: Payment[]
  /** Owed when above zero, paid ahead when below. */
  balance: number
  state: State
  /** The oldest month with something still owed. */
  since?: string
  /** For each payment, how much of it went to rent rather than water or other charges. */
  rentPaid: Map<string, number>
}

/** Each payment settles the oldest bill first. */
export function accountOf(book: Book, tenancy: Tenancy, today: string, dueDay: number): Account {
  const thisMonth = monthOf(today)
  const bills = billsOf(book, tenancy, thisMonth).map((bill) => ({ ...bill, left: bill.amount }))
  const payments = paymentsOf(book, tenancy.id)
  const rentPaid = new Map<string, number>()
  let next = 0

  const settle = (amount: number): number => {
    let money = amount
    let toOther = 0
    while (money > 0 && next < bills.length) {
      const bill = bills[next]
      const part = Math.min(money, bill.left)
      bill.left -= part
      money -= part
      if (bill.kind === 'water' || bill.kind === 'other') toOther += part
      if (bill.left === 0) next += 1
    }
    return amount - toOther
  }

  settle(Math.max(0, -tenancy.opening))
  // Money paid ahead has no bill yet, so it counts as rent.
  for (const payment of payments) rentPaid.set(payment.id, settle(payment.amount))

  const billed = bills.reduce((sum, bill) => sum + bill.amount, 0)
  const paid = payments.reduce((sum, payment) => sum + payment.amount, 0)
  const balance = billed + Math.min(0, tenancy.opening) - paid
  const since = bills.find((bill) => bill.left > 0)?.month
  const behind = bills.some((bill) => bill.left > 0 && (bill.month < thisMonth || bill.kind === 'opening'))
  const late = behind || Number(today.slice(8)) > dueDay
  return { bills, payments, balance, state: balance <= 0 ? 'paid' : late ? 'late' : 'due', since, rentPaid }
}

export interface MonthReport {
  billed: number
  received: number
  rentReceived: number
}

/** What was billed for a month, and the money that arrived during it. */
export function reportFor(book: Book, months: string[], today: string): Map<string, MonthReport> {
  const report = new Map<string, MonthReport>(
    months.map((month) => [month, { billed: 0, received: 0, rentReceived: 0 }]),
  )
  for (const tenancy of book.tenancies) {
    const account = accountOf(book, tenancy, today, 31)
    for (const bill of account.bills) {
      const month = report.get(bill.month)
      if (month && bill.kind !== 'opening') month.billed += bill.amount
    }
    for (const payment of account.payments) {
      const month = report.get(monthOf(payment.day))
      if (!month) continue
      month.received += payment.amount
      month.rentReceived += account.rentPaid.get(payment.id) ?? 0
    }
  }
  return report
}
