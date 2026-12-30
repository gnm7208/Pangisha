import { Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { primary, secondary } from '../components/Button'
import { Facade, type Home } from '../components/Facade'
import { page } from '../components/Layout'
import { changeBook, useBook } from '../hooks/useBook'
import { useNow } from '../hooks/useNow'
import { useTitle } from '../hooks/useTitle'
import { currentTenancy } from '../lib/book'
import { dayKey, monthKey, monthName } from '../lib/dates'
import { accountOf, reportFor, STATE_NAME } from '../lib/ledger'
import { ksh } from '../lib/money'
import { sampleBook } from '../lib/sample'
import { useSettings } from '../lib/settings'

function Welcome() {
  const navigate = useNavigate()
  return (
    <main className={page}>
      <p className="mb-8 flex items-center gap-2 text-xl font-extrabold sm:hidden">
        <img src="/icon.svg" alt="" className="size-9 rounded-lg" /> Pangisha
      </p>
      <h1 className="max-w-xl text-5xl font-extrabold">Know who has paid, before you call anyone</h1>
      <p className="mt-4 max-w-xl text-lg text-muted">
        Pangisha keeps the rent book for your houses. Paste your M-PESA messages and it finds the tenant for each payment. Everything
        stays on this device and works without internet.
      </p>
      <div className="mt-7 flex flex-wrap gap-3">
        <Link to="/unit/new" className={primary}>Add your first house</Link>
        <button
          type="button"
          className={secondary}
          onClick={() => {
            changeBook(() => sampleBook(new Date()))
            navigate('/')
          }}
        >
          Look around with sample tenants
        </button>
      </div>
      <p className="mt-4 text-muted">
        Used it before? <Link to="/settings" className="font-semibold text-accent-text underline">Open a backup</Link>
      </p>
    </main>
  )
}

const byName = new Intl.Collator('en', { numeric: true }).compare

export function HomePage() {
  useTitle('Rent')
  const book = useBook()
  const now = useNow()
  const { dueDay } = useSettings()
  if (book.units.length === 0) return <Welcome />

  const today = dayKey(now)
  const month = monthKey(now)
  const { received } = reportFor(book, [month], today).get(month)!
  const homes: Home[] = book.units
    .map((unit) => {
      const tenancy = currentTenancy(book, unit.id)
      return { unit, tenancy, account: tenancy && accountOf(book, tenancy, today, dueDay) }
    })
    .sort((a, b) => byName(a.unit.building, b.unit.building) || byName(a.unit.name, b.unit.name))
  const buildings = [...new Set(homes.map((home) => home.unit.building))]
  const units = new Map(book.units.map((unit) => [unit.id, unit]))
  const owing = book.tenancies
    .map((tenancy) => ({ tenancy, unit: units.get(tenancy.unitId)!, account: accountOf(book, tenancy, today, dueDay) }))
    .filter(({ account }) => account.balance > 0)
    .sort((a, b) => b.account.balance - a.account.balance)
  const owed = owing.reduce((sum, { account }) => sum + account.balance, 0)

  return (
    <main className={page}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl font-extrabold">{monthName(month)}</h1>
        <Link to="/unit/new" className={secondary}><Plus aria-hidden className="size-5" /> Add a house</Link>
      </div>
      <dl className="mt-5 flex flex-wrap gap-x-12 gap-y-3">
        <div>
          <dt className="text-muted">Received this month</dt>
          <dd className="text-3xl font-bold">{ksh(received)}</dd>
        </div>
        <div>
          <dt className="text-muted">Still owed in total</dt>
          <dd className="text-3xl font-bold">{ksh(owed)}</dd>
        </div>
      </dl>

      <div className="mt-7 space-y-5">
        {buildings.map((name) => (
          <Facade key={name} name={name} homes={homes.filter((home) => home.unit.building === name)} />
        ))}
      </div>

      <h2 className="mt-10 text-2xl font-bold">Who owes</h2>
      {owing.length === 0 ? (
        <p className="mt-2 text-lg text-muted">Nobody. Every tenant is paid up.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {owing.map(({ tenancy, unit, account }) => (
            <li key={tenancy.id}>
              <Link
                to={tenancy.lastMonth ? `/unit/${unit.id}?tenant=${tenancy.id}` : `/unit/${unit.id}`}
                className="hover-tint flex min-h-16 items-center justify-between gap-4 px-1 py-3"
              >
                <span className="min-w-0">
                  <span className="block truncate text-lg font-semibold">{tenancy.name}</span>
                  <span className="block text-muted">
                    {unit.name}
                    {tenancy.lastMonth ? ', moved out' : ''}
                    {account.since && account.since < month ? `, since ${monthName(account.since)}` : ''}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-lg font-bold">{ksh(account.balance)}</span>
                  <span className={account.state === 'late' ? 'font-semibold text-bad' : 'text-muted'}>{STATE_NAME[account.state]}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
