import { MessageCircle, MessageSquare, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { BackLink } from '../components/BackLink'
import { Button, primary, secondary } from '../components/Button'
import { ConfirmButton } from '../components/ConfirmButton'
import { Field, Select } from '../components/Field'
import { page } from '../components/Layout'
import { useForm } from '../components/useForm'
import { changeBook, useBook } from '../hooks/useBook'
import { useNow } from '../hooks/useNow'
import { useTitle } from '../hooks/useTitle'
import {
  addPayments, currentTenancy, moveOut, newId, removeCharge, removePayment, rentIn, saveCharge, saveTenancy,
  type Method, type Payment, type Tenancy, type Unit,
} from '../lib/book'
import { dayKey, dayName, isDay, isMonth, monthKey, monthName } from '../lib/dates'
import { accountOf, STATE_NAME, type Account } from '../lib/ledger'
import { receipt, reminder, smsLink, whatsAppLink } from '../lib/messages'
import { ksh, moneyInput, parseMoney } from '../lib/money'
import { showPhone } from '../lib/phone'
import { useSettings } from '../lib/settings'

const METHODS: Record<Method, string> = { mpesa: 'M-PESA', cash: 'Cash', bank: 'Bank' }

/** Both open the phone's own app with the words ready. The landlord presses send. */
const SendLinks = ({ phone, text, what }: { phone: string; text: string; what: string }) => (
  <div className="flex flex-wrap gap-3">
    <a href={whatsAppLink(phone, text)} target="_blank" rel="noreferrer" className={secondary}>
      <MessageCircle aria-hidden className="size-5" /> {what} on WhatsApp
    </a>
    <a href={smsLink(phone, text)} className={secondary}>
      <MessageSquare aria-hidden className="size-5" /> {what} by SMS
    </a>
  </div>
)

function PaymentForm({ tenancy, balance, today, onSaved }: { tenancy: Tenancy; balance: number; today: string; onSaved: (payment: Payment) => void }) {
  const book = useBook()
  const { errors, onSubmit } = useForm((read) => {
    const amount = parseMoney(read('amount'))
    const day = read('day')
    const code = read('code').toUpperCase()
    const used = code !== '' && book.payments.some((payment) => payment.code === code)
    if (!amount || !isDay(day) || day > today || used) {
      return {
        amount: amount ? undefined : 'Enter how much was paid.',
        day: !isDay(day) ? 'Choose the day it was paid.' : day > today ? 'That day has not come yet.' : undefined,
        code: used ? 'A payment with this code is already in the book.' : undefined,
      }
    }
    const payment: Payment = {
      id: newId(), tenancyId: tenancy.id, amount, day, method: read('method') as Method, ...(code && { code }),
    }
    changeBook((current) => addPayments(current, [payment]))
    onSaved(payment)
    return undefined
  })
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      <Field label="Amount (KSh)" name="amount" inputMode="decimal" defaultValue={moneyInput(Math.max(0, balance))} error={errors.amount} autoComplete="off" autoFocus />
      <Field label="Day" name="day" type="date" max={today} defaultValue={today} error={errors.day} />
      <Select label="Paid by" name="method" defaultValue="cash">
        {Object.entries(METHODS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </Select>
      <Field label="M-PESA code, if any" name="code" error={errors.code} autoComplete="off" autoCapitalize="characters" />
      <div className="sm:col-span-2"><Button type="submit">Save payment</Button></div>
    </form>
  )
}

function ChargeForm({ tenancy, month, onSaved }: { tenancy: Tenancy; month: string; onSaved: () => void }) {
  const { errors, onSubmit } = useForm((read) => {
    const amount = parseMoney(read('amount'))
    const note = read('note')
    const chosen = read('month')
    if (!amount || !note || !isMonth(chosen)) {
      return {
        note: note ? undefined : 'Say what it is for.',
        amount: amount ? undefined : 'Enter an amount.',
        month: isMonth(chosen) ? undefined : 'Choose a month.',
      }
    }
    changeBook((book) => saveCharge(book, { id: newId(), tenancyId: tenancy.id, month: chosen, kind: 'other', amount, note }))
    onSaved()
    return undefined
  })
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      <Field label="What for" hint="Such as garbage or a repair." name="note" maxLength={60} error={errors.note} autoComplete="off" autoFocus />
      <Field label="Amount (KSh)" name="amount" inputMode="decimal" error={errors.amount} autoComplete="off" />
      <Field label="Month" name="month" type="month" defaultValue={month} max={month} error={errors.month} />
      <div className="sm:col-span-2"><Button type="submit">Add to the bill</Button></div>
    </form>
  )
}

function MoveOutForm({ tenancy, month, onSaved }: { tenancy: Tenancy; month: string; onSaved: () => void }) {
  const { errors, onSubmit } = useForm((read) => {
    const last = read('last')
    if (!isMonth(last) || last < tenancy.firstMonth) return { last: 'Choose a month after they moved in.' }
    changeBook((book) => saveTenancy(book, moveOut(tenancy, last)))
    onSaved()
    return undefined
  })
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      <Field label="Last month to charge rent for" hint="Their records are kept." name="last" type="month" defaultValue={month} error={errors.last} autoFocus />
      <div className="sm:col-span-2"><Button type="submit">Move out</Button></div>
    </form>
  )
}

interface Line {
  key: string
  month: string
  label: string
  detail?: string
  amount: number
  balance: number
  remove?: { what: string; run: () => void }
}

/** Bills and payments in one list, newest first, each with the balance after it. */
function linesOf(tenancy: Tenancy, { bills, payments }: Account): Line[] {
  const entries = [
    ...bills.map((bill, index) => ({
      key: `bill-${index}`,
      at: bill.kind === 'opening' ? '' : `${bill.month}-00`,
      month: bill.month,
      label: bill.label,
      detail: undefined,
      amount: bill.amount,
      // Water comes from the meter readings, so it is changed there.
      remove: bill.chargeId && bill.kind === 'other'
        ? { what: `${bill.label}, ${ksh(bill.amount)}`, run: () => changeBook((book) => removeCharge(book, bill.chargeId!)) }
        : undefined,
    })),
    ...payments.map((payment) => ({
      key: payment.id,
      at: payment.day,
      month: payment.day.slice(0, 7),
      label: `Paid, ${METHODS[payment.method]}`,
      detail: [dayName(payment.day), payment.code, payment.note].filter(Boolean).join(', '),
      amount: -payment.amount,
      remove: {
        what: `the payment of ${ksh(payment.amount)} on ${dayName(payment.day)}`,
        run: () => changeBook((book) => removePayment(book, payment.id)),
      },
    })),
  ].sort((a, b) => a.at.localeCompare(b.at))
  let balance = Math.min(0, tenancy.opening)
  return entries.map((entry) => ({ ...entry, balance: (balance += entry.amount) })).reverse()
}

type Open = 'payment' | 'charge' | 'moveOut'

function TenantBook({ unit, tenancy }: { unit: Unit; tenancy: Tenancy }) {
  const book = useBook()
  const settings = useSettings()
  const now = useNow()
  const [open, setOpen] = useState<Open>()
  const [saved, setSaved] = useState<Payment>()
  const today = dayKey(now)
  const month = monthKey(now)
  const account = accountOf(book, tenancy, today, settings.dueDay)
  const { balance, state } = account
  const lines = linesOf(tenancy, account)
  const lastPayment = saved && account.payments.find((payment) => payment.id === saved.id)
  const toggle = (next: Open) => {
    setSaved(undefined)
    setOpen(open === next ? undefined : next)
  }

  return (
    <>
      <div className="mt-6 flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
        <div>
          <h2 className="text-2xl font-bold">{tenancy.name}</h2>
          <p className="text-muted">
            {tenancy.phone && <a href={`tel:+${tenancy.phone}`} className="inline-flex min-h-11 items-center font-medium text-accent-text underline">{showPhone(tenancy.phone)}</a>}
            {tenancy.phone && ' · '}
            {tenancy.lastMonth ? `Left after ${monthName(tenancy.lastMonth)}` : `${ksh(rentIn(tenancy, month))} a month`}
          </p>
        </div>
        <div className="sm:text-right">
          <p className="text-muted">{balance < 0 ? 'Paid ahead' : 'Owes'}</p>
          <p className="text-3xl font-bold">{ksh(Math.abs(balance))}</p>
          {balance > 0 && (
            <p className={state === 'late' ? 'font-semibold text-bad' : 'text-muted'}>
              {STATE_NAME[state]}{account.since && account.since < month ? ` since ${monthName(account.since)}` : ''}
            </p>
          )}
        </div>
      </div>

      {tenancy.lastMonth && tenancy.deposit > 0 && (
        <p className="mt-4 rounded-xl bg-surface px-4 py-3">
          {balance >= tenancy.deposit
            ? `The deposit of ${ksh(tenancy.deposit)} covers part of what is owed.`
            : `Deposit to return: ${ksh(tenancy.deposit - balance)} (${ksh(tenancy.deposit)} held${balance > 0 ? `, less ${ksh(balance)} owed` : balance < 0 ? `, plus ${ksh(-balance)} paid ahead` : ''}).`}
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" aria-expanded={open === 'payment'} onClick={() => toggle('payment')} className={primary}>Record a payment</button>
        <button type="button" aria-expanded={open === 'charge'} onClick={() => toggle('charge')} className={secondary}>Add a charge</button>
        {!tenancy.lastMonth && (
          <button type="button" aria-expanded={open === 'moveOut'} onClick={() => toggle('moveOut')} className={secondary}>Move out</button>
        )}
      </div>
      {open && (
        <div className="enter mt-4 max-w-xl rounded-2xl bg-surface p-5">
          {open === 'payment' && (
            <PaymentForm tenancy={tenancy} balance={balance} today={today} onSaved={(payment) => { setSaved(payment); setOpen(undefined) }} />
          )}
          {open === 'charge' && <ChargeForm tenancy={tenancy} month={month} onSaved={() => setOpen(undefined)} />}
          {open === 'moveOut' && <MoveOutForm tenancy={tenancy} month={month} onSaved={() => setOpen(undefined)} />}
        </div>
      )}
      {lastPayment && (
        <div role="status" className="enter mt-4 max-w-xl rounded-2xl bg-good-bg p-5">
          <p className="mb-3 font-semibold text-good">{ksh(lastPayment.amount)} saved.</p>
          {tenancy.phone && (
            <SendLinks phone={tenancy.phone} what="Receipt" text={receipt(tenancy, unit, account, lastPayment, settings.language)} />
          )}
        </div>
      )}
      {!open && !lastPayment && balance > 0 && tenancy.phone && (
        <div className="mt-4"><SendLinks phone={tenancy.phone} what="Remind" text={reminder(tenancy, unit, account, settings)} /></div>
      )}

      <h2 className="mt-10 text-2xl font-bold">Record</h2>
      {lines.length === 0 ? (
        <p className="mt-2 text-muted">Nothing yet. The first rent is billed in {monthName(tenancy.firstMonth)}.</p>
      ) : (
        <ol className="mt-3 divide-y divide-line border-y border-line">
          {lines.map((line) => (
            <li key={line.key} className="grid min-h-16 grid-cols-[1fr_auto_2.75rem] items-center gap-x-3 py-2">
              <span className="min-w-0">
                <span className="block font-medium">{line.label}</span>
                {line.detail && <span className="block text-sm break-words text-muted">{line.detail}</span>}
              </span>
              <span className="text-right">
                <span className={`block font-bold ${line.amount < 0 ? 'text-good' : ''}`}>{line.amount < 0 ? '−' : '+'}{ksh(Math.abs(line.amount)).replace('KSh ', '')}</span>
                <span className="block text-sm text-muted">
                  {line.balance < 0 ? 'ahead ' : 'owes '}{ksh(Math.abs(line.balance)).replace('KSh ', '')}
                </span>
              </span>
              {line.remove ? (
                <ConfirmButton
                  icon={<Trash2 aria-hidden className="size-5" />}
                  label={`Delete ${line.remove.what}`}
                  title="Delete this line?"
                  text={`This deletes ${line.remove.what}. It cannot be undone.`}
                  confirm="Delete"
                  onConfirm={line.remove.run}
                />
              ) : <span />}
            </li>
          ))}
        </ol>
      )}
    </>
  )
}

export function UnitPage() {
  const { unitId } = useParams()
  const [search] = useSearchParams()
  const book = useBook()
  const unit = book.units.find((item) => item.id === unitId)
  useTitle(unit?.name ?? 'House')
  if (!unit) return <Navigate to="/" replace />
  const tenancies = book.tenancies.filter((tenancy) => tenancy.unitId === unit.id)
  const current = currentTenancy(book, unit.id)
  const shown = tenancies.find((tenancy) => tenancy.id === search.get('tenant')) ?? current
  const others = tenancies.filter((tenancy) => tenancy !== shown).reverse()

  return (
    <main className={page}>
      <BackLink to="/">Rent</BackLink>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl font-extrabold">
          {unit.name}
          {unit.building && <span className="block text-lg font-medium text-muted">{unit.building}</span>}
        </h1>
        <Link to={`/unit/${unit.id}/edit`} className={secondary}>
          <Pencil aria-hidden className="size-5" /> {current ? 'Change details' : 'Add a tenant'}
        </Link>
      </div>
      {shown ? <TenantBook key={shown.id} unit={unit} tenancy={shown} /> : <p className="mt-6 text-lg text-muted">Nobody lives here now.</p>}
      {others.length > 0 && (
        <section className="mt-10">
          <h2 className="text-2xl font-bold">Other tenants</h2>
          <ul className="mt-2">
            {others.map((tenancy) => (
              <li key={tenancy.id}>
                <Link to={`/unit/${unit.id}?tenant=${tenancy.id}`} className="inline-flex min-h-11 items-center font-medium text-accent-text underline">
                  {tenancy.name}, {tenancy.lastMonth ? `until ${monthName(tenancy.lastMonth)}` : 'lives here now'}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}
