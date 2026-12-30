import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { Unit } from '../lib/book'
import { STATE_NAME, type Account } from '../lib/ledger'

export interface Home {
  unit: Unit
  account?: Account
}

/** How much of the newest month's bill is covered once older debts are counted. */
function share({ bills, balance }: Account): number {
  if (balance <= 0) return 1
  const month = bills.at(-1)?.month
  const billed = bills.filter((bill) => bill.month === month).reduce((sum, bill) => sum + bill.amount, 0)
  return billed ? Math.min(0.9, Math.max(0, 1 - balance / billed)) : 0
}

/** A building at dusk. A window is lit when its rent is paid, and part lit when some of it is. */
export const Facade = ({ name, homes }: { name: string; homes: Home[] }) => (
  <section aria-label={name || 'Homes'} className="overflow-hidden rounded-2xl bg-wall text-white">
    {name && <h2 className="px-4 pt-4 text-xl font-bold">{name}</h2>}
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-x-3 gap-y-4 p-4">
      {homes.map(({ unit, account }) => (
        <li key={unit.id}>
          <Link to={`/unit/${unit.id}`} className="press block rounded-lg outline-white">
            {account ? (
              <span
                aria-hidden
                className="lit block aspect-[5/4] rounded-md border-2 border-pane"
                style={{ '--share': `${share(account) * 100}%` } as CSSProperties}
              />
            ) : (
              <span aria-hidden className="block aspect-[5/4] rounded-md border-2 border-dashed border-white/45" />
            )}
            <span className="mt-1.5 block truncate font-bold narrow">{unit.name}</span>
            <span className={`block text-sm ${account?.state === 'late' ? 'font-semibold text-[#ffb9af]' : 'text-white/80'}`}>
              {account ? STATE_NAME[account.state] : 'Empty'}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  </section>
)
