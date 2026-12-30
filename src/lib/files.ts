import { cleanBook, type Book } from './book'
import { accountOf } from './ledger'
import { isRecord, parseJson } from './json'
import { cleanSettings, type Settings } from './settings'

export interface Backup {
  book: Book
  settings: Settings
}

export const createBackup = (data: Backup, now: Date): string =>
  JSON.stringify({ app: 'pangisha', kind: 'backup', savedAt: now.toISOString(), ...data })

/** Undefined when the file is not a Pangisha backup. */
export function readBackup(text: string): Backup | undefined {
  const data = parseJson(text)
  if (!isRecord(data) || data.app !== 'pangisha' || data.kind !== 'backup') return undefined
  if (!isRecord(data.book) || data.book.version !== 1) return undefined
  return { book: cleanBook(data.book), settings: cleanSettings(data.settings) }
}

/** Quote a cell, and stop a spreadsheet from running a name that starts like a formula. */
const cell = (value: string | number): string => {
  const text = typeof value === 'string' && /^[=+\-@\t]/.test(value) ? `'${value}` : String(value)
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** Every payment as a spreadsheet, oldest first. */
export function paymentsCsv(book: Book, today: string): string {
  const units = new Map(book.units.map((unit) => [unit.id, unit]))
  const rows = book.tenancies.flatMap((tenancy) => {
    const unit = units.get(tenancy.unitId)
    const { payments, rentPaid } = accountOf(book, tenancy, today, 31)
    return payments.map((payment) => [
      payment.day,
      unit?.building ?? '',
      unit?.name ?? '',
      tenancy.name,
      payment.amount / 100,
      (rentPaid.get(payment.id) ?? 0) / 100,
      payment.method,
      payment.code ?? '',
      payment.note ?? '',
    ])
  })
  rows.sort((a, b) => String(a[0]).localeCompare(String(b[0])))
  const heading = ['Date', 'Building', 'Unit', 'Tenant', 'Amount (KSh)', 'Of which rent (KSh)', 'Method', 'M-PESA code', 'Note']
  return [heading, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')
}

export function downloadFile(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // Some browsers read the file only after this function returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
