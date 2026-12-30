import { Download } from 'lucide-react'
import { useState } from 'react'
import { secondary } from '../components/Button'
import { Select } from '../components/Field'
import { page } from '../components/Layout'
import { useBook } from '../hooks/useBook'
import { useNow } from '../hooks/useNow'
import { useTitle } from '../hooks/useTitle'
import { addMonths, dayKey, monthKey, monthName, monthOf, monthsBetween, shortMonth } from '../lib/dates'
import { downloadFile, paymentsCsv } from '../lib/files'
import { reportFor } from '../lib/ledger'
import { ksh } from '../lib/money'
import { TAX, taxOn } from '../lib/tax'

function Tax({ month, rent, yearRent }: { month: string; rent: number; yearRent: number }) {
  const { tax, levy } = taxOn(rent)
  return (
    <section className="mt-10 max-w-2xl">
      <h2 className="text-2xl font-bold">Rental income tax for {monthName(month)}</h2>
      <dl className="mt-3 divide-y divide-line border-y border-line text-lg">
        {[
          ['Rent received, without water or other charges', rent],
          ['Monthly rental income tax, 7.5%', tax],
          ['Affordable housing levy, 1.5%', levy],
        ].map(([label, amount]) => (
          <div key={label} className="flex justify-between gap-6 py-2.5">
            <dt>{label}</dt>
            <dd className="shrink-0 font-semibold">{ksh(amount as number)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-6 py-2.5 font-bold">
          <dt>Due by {TAX.dueDay} {monthName(addMonths(month, 1))}</dt>
          <dd className="shrink-0">{ksh(tax + levy)}</dd>
        </div>
      </dl>
      <p className="mt-3 text-muted">
        This is an estimate, not advice. It applies to people living in Kenya who let homes for more than {ksh(TAX.from)} and up to{' '}
        {ksh(TAX.to)} a year.
        {yearRent <= TAX.from && ` Your book shows ${ksh(yearRent)} of rent in ${month.slice(0, 4)}, which is not above the lower limit.`}
        {yearRent > TAX.to && ` Your book shows ${ksh(yearRent)} in ${month.slice(0, 4)}, which is above the upper limit.`}{' '}
        <a href={TAX.source} target="_blank" rel="noreferrer" className="font-semibold text-accent-text underline">KRA’s 2026/27 guide</a>
      </p>
    </section>
  )
}

export function ReportPage() {
  useTitle('Report')
  const book = useBook()
  const now = useNow()
  const today = dayKey(now)
  const thisMonth = monthKey(now)
  const firsts = [...book.tenancies.map((tenancy) => tenancy.firstMonth), ...book.payments.map((payment) => monthOf(payment.day))]
  const first = firsts.reduce((a, b) => (a < b ? a : b), thisMonth)
  const [month, setMonth] = useState(thisMonth)
  const year = month.slice(0, 4)
  const all = monthsBetween(first, thisMonth)
  const months = all.filter((key) => key.startsWith(year))
  const report = reportFor(book, months, today)
  const rows = months.map((key) => ({ key, ...report.get(key)! }))
  const total = (field: 'billed' | 'received' | 'rentReceived') => rows.reduce((sum, row) => sum + row[field], 0)
  const most = Math.max(1, ...rows.map((row) => Math.max(row.billed, row.received)))

  return (
    <main className={page}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl font-extrabold">Report</h1>
        <button
          type="button"
          disabled={book.payments.length === 0}
          onClick={() => downloadFile(`pangisha-payments-${today}.csv`, `\uFEFF${paymentsCsv(book, today)}`, 'text/csv')}
          className={`${secondary} disabled:opacity-45`}
        >
          <Download aria-hidden className="size-5" /> Save as a spreadsheet
        </button>
      </div>
      <div className="mt-5 max-w-xs">
        <Select label="Month" value={month} onChange={(event) => setMonth(event.target.value)}>
          {[...all].reverse().map((key) => <option key={key} value={key}>{monthName(key)}</option>)}
        </Select>
      </div>
      <h2 className="mt-8 text-2xl font-bold">{year}</h2>
      <table className="mt-3 w-full border-y border-line">
        <thead>
          <tr className="text-muted">
            <th scope="col" className="py-2 text-left font-medium">Month</th>
            <th scope="col" className="hidden w-2/5 sm:table-cell"><span className="sr-only">Share received</span></th>
            <th scope="col" className="py-2 text-right font-medium">Billed</th>
            <th scope="col" className="py-2 text-right font-medium">Received</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className={`border-t border-line ${row.key === month ? 'font-bold' : ''}`}>
              <th scope="row" className="py-2.5 text-left font-[inherit]">{shortMonth(row.key)}</th>
              <td className="hidden px-6 sm:table-cell" aria-hidden>
                <span className="relative block h-3 overflow-hidden rounded-full bg-line" style={{ width: `${(Math.max(row.billed, row.received) / most) * 100}%` }}>
                  <span
                    className="absolute inset-y-0 left-0 rounded-full bg-accent"
                    style={{ width: `${(row.received / Math.max(1, row.billed, row.received)) * 100}%` }}
                  />
                </span>
              </td>
              <td className="text-right">{ksh(row.billed).replace('KSh ', '')}</td>
              <td className="text-right">{ksh(row.received).replace('KSh ', '')}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-edge font-bold">
            <th scope="row" className="py-2.5 text-left">Total, KSh</th>
            <td className="hidden sm:table-cell" />
            <td className="text-right">{ksh(total('billed')).replace('KSh ', '')}</td>
            <td className="text-right">{ksh(total('received')).replace('KSh ', '')}</td>
          </tr>
        </tfoot>
      </table>
      <p className="mt-2 text-muted">Received counts money by the day it arrived, even when it paid for an older month.</p>
      <Tax month={month} rent={report.get(month)?.rentReceived ?? 0} yearRent={total('rentReceived')} />
    </main>
  )
}
