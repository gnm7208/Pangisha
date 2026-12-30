import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, secondary } from '../components/Button'
import { box } from '../components/Field'
import { page } from '../components/Layout'
import { changeBook, useBook } from '../hooks/useBook'
import { useTitle } from '../hooks/useTitle'
import { addPayments, newId, saveTenancy, type Book } from '../lib/book'
import { dayName } from '../lib/dates'
import { learnPayer, matchMessage, type Reason } from '../lib/match'
import { readMpesa, type MpesaMessage, type MpesaResult } from '../lib/mpesa'
import { ksh } from '../lib/money'

const REASONS: Record<Reason, string> = {
  phone: 'Same phone number',
  'hidden-phone': 'Same name, and the digits that show agree',
  payer: 'Paid for this tenant before',
  account: 'Typed this house as the account',
  name: 'Same name. Please check',
}

function save(messages: MpesaMessage[], chosen: Record<string, string>) {
  changeBook((book) => {
    const kept = messages.filter((message) => chosen[message.code])
    const learned = kept.reduce<Book>((next, message) => {
      const tenancy = next.tenancies.find((item) => item.id === chosen[message.code])
      return tenancy ? saveTenancy(next, learnPayer(tenancy, message)) : next
    }, book)
    return addPayments(
      learned,
      kept.map(({ code, amount, day, sender }) => ({
        id: newId(), tenancyId: chosen[code], amount, day, method: 'mpesa' as const, code, note: sender,
      })),
    )
  })
}

function Review({ result, onDone, onBack }: { result: MpesaResult; onDone: (count: number) => void; onBack: () => void }) {
  const book = useBook()
  const saved = new Set(book.payments.map((payment) => payment.code))
  const fresh = result.messages.filter((message) => !saved.has(message.code))
  const already = result.messages.length - fresh.length
  const [matches] = useState(() => new Map(fresh.map((message) => [message.code, matchMessage(book, message)])))
  const [chosen, setChosen] = useState<Record<string, string>>(() =>
    Object.fromEntries(fresh.map(({ code }) => [code, matches.get(code)?.tenancyId ?? ''])),
  )
  const count = fresh.filter((message) => chosen[message.code]).length
  const names = new Map(book.units.map((unit) => [unit.id, [unit.building, unit.name].filter(Boolean).join(' ')]))
  const tenants = book.tenancies
    .map((tenancy) => ({
      id: tenancy.id,
      label: `${names.get(tenancy.unitId)}, ${tenancy.name}${tenancy.lastMonth ? ' (left)' : ''}`,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'en', { numeric: true }))

  return (
    <>
      <h1 className="text-4xl font-extrabold">Check the payments</h1>
      {already > 0 && <p className="mt-3 text-muted">{already === 1 ? '1 payment is' : `${already} payments are`} already in the book and left out here.</p>}
      {fresh.length > 0 && (
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {fresh.map((message) => {
            const match = matches.get(message.code)
            const tenancyId = chosen[message.code]
            return (
              <li key={message.code} className="grid gap-x-8 gap-y-2 py-4 sm:grid-cols-2 sm:items-center">
                <div>
                  <p className="text-xl font-bold">{ksh(message.amount)}</p>
                  <p>{message.sender}</p>
                  <p className="text-sm text-muted">
                    {dayName(message.day)}, {message.code}{message.account ? `, account ${message.account}` : ''}
                  </p>
                </div>
                <div>
                  <select
                    aria-label={`Who paid ${ksh(message.amount)}, sent by ${message.sender}`}
                    value={tenancyId}
                    onChange={(event) => setChosen({ ...chosen, [message.code]: event.target.value })}
                    className={box}
                  >
                    <option value="">Not rent, leave it out</option>
                    {tenants.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                  </select>
                  <p className="mt-1 text-sm text-muted">
                    {match && match.tenancyId === tenancyId
                      ? REASONS[match.reason]
                      : tenancyId
                        ? 'Pangisha will remember this sender'
                        : match
                          ? 'Left out'
                          : 'No tenant found. Choose one if this is rent'}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {fresh.length === 0 && result.unread.length === 0 && <p className="mt-4 text-lg">Nothing new to add.</p>}
      {result.unread.length > 0 && (
        <section className="mt-6">
          <h2 className="text-xl font-bold">Could not read these</h2>
          <p className="text-muted">Record them by hand on the tenant’s page if they are rent.</p>
          <ul className="mt-2 space-y-2">
            {result.unread.map((message) => <li key={message} className="rounded-xl bg-surface px-4 py-3 text-sm break-words">{message}</li>)}
          </ul>
        </section>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        {count > 0 && (
          <Button onClick={() => { save(fresh, chosen); onDone(count) }}>
            Save {count === 1 ? '1 payment' : `${count} payments`}
          </Button>
        )}
        <button type="button" onClick={onBack} className={secondary}>Back</button>
      </div>
    </>
  )
}

export function PaymentsPage() {
  useTitle('M-PESA payments')
  const book = useBook()
  const [text, setText] = useState('')
  const [result, setResult] = useState<MpesaResult>()
  const [message, setMessage] = useState<{ ok: boolean; text: string }>()

  if (result) {
    return (
      <main className={page}>
        <Review
          result={result}
          onBack={() => setResult(undefined)}
          onDone={(count) => {
            setResult(undefined)
            setText('')
            setMessage({ ok: true, text: count === 1 ? '1 payment saved.' : `${count} payments saved.` })
          }}
        />
      </main>
    )
  }

  function read() {
    const found = readMpesa(text)
    if (found.messages.length === 0 && found.unread.length === 0) {
      setMessage({ ok: false, text: 'No M-PESA messages about money received were found. Paste the whole message, from the code at the start.' })
      return
    }
    setMessage(undefined)
    setResult(found)
  }

  return (
    <main className={page}>
      <h1 className="text-4xl font-extrabold">Paste M-PESA messages</h1>
      <p className="mt-2 max-w-xl text-lg text-muted">
        Copy the messages you got when tenants paid, as many as you like. Nothing leaves this device.
      </p>
      {book.tenancies.length === 0 && (
        <p className="mt-4">
          You need a tenant first. <Link to="/unit/new" className="font-semibold text-accent-text underline">Add a house</Link>
        </p>
      )}
      <label htmlFor="messages" className="mt-6 block font-semibold">Messages</label>
      <textarea
        id="messages"
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={9}
        placeholder="TCO7A1B2C3 Confirmed. You have received Ksh12,000.00 from …"
        className={`${box} mt-1.5 py-3`}
      />
      {message && (
        <p role={message.ok ? 'status' : 'alert'} className={`mt-3 rounded-xl px-4 py-3 font-medium ${message.ok ? 'bg-good-bg text-good' : 'bg-bad-bg text-bad'}`}>
          {message.text}
        </p>
      )}
      <Button onClick={read} disabled={!text.trim() || book.tenancies.length === 0} className="mt-4">Find the tenants</Button>
    </main>
  )
}
