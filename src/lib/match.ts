import type { Book, Payer, Tenancy } from './book'
import type { MpesaMessage } from './mpesa'
import { couldMatch, isFull } from './phone'

export type Reason = 'phone' | 'hidden-phone' | 'payer' | 'account' | 'name'

export interface Match {
  tenancyId: string
  reason: Reason
}

const words = (name: string): string[] => name.toLowerCase().split(/[^a-z']+/).filter((word) => word.length > 1)
const shared = (a: string, b: string): number => {
  const others = new Set(words(b))
  return new Set(words(a).filter((word) => others.has(word))).size
}
const plain = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]/g, '')

const people = (tenancy: Tenancy): (Payer & { tenant: boolean })[] => [
  { name: tenancy.name, tenant: true, ...(tenancy.phone && { phone: { lead: tenancy.phone, tail: '' } }) },
  ...tenancy.payers.map((payer) => ({ ...payer, tenant: false })),
]

/** Why this message could be from this tenancy, strongest reason first. */
function reasonFor(book: Book, tenancy: Tenancy, message: MpesaMessage): Reason | undefined {
  const unit = book.units.find((item) => item.id === tenancy.unitId)
  if (message.account && unit) {
    const account = plain(message.account)
    if (account !== '' && (account === plain(unit.name) || account === plain(unit.building + unit.name))) return 'account'
  }
  for (const person of people(tenancy)) {
    if (!message.phone || !person.phone || !couldMatch(message.phone, person.phone)) continue
    // Two full numbers settle it. With digits hidden, a stranger could fit, so a name has to agree too.
    if (isFull(message.phone) && isFull(person.phone)) return person.tenant ? 'phone' : 'payer'
    if (shared(person.name, message.sender) > 0) return person.tenant ? 'hidden-phone' : 'payer'
  }
  // Without a number, two names in common are enough to suggest someone.
  const nameOnly = people(tenancy).some(
    (person) => (!message.phone || !person.phone) && shared(person.name, message.sender) >= 2,
  )
  return nameOnly ? 'name' : undefined
}

/** The one tenancy a payment belongs to. Undefined when nobody fits, or when more than one does. */
export function matchMessage(book: Book, message: MpesaMessage): Match | undefined {
  const living = book.tenancies.filter((tenancy) => !tenancy.lastMonth)
  const gone = book.tenancies.filter((tenancy) => tenancy.lastMonth)
  for (const group of [living, gone]) {
    const fits = group.flatMap((tenancy) => {
      const reason = reasonFor(book, tenancy, message)
      return reason ? [{ tenancyId: tenancy.id, reason }] : []
    })
    // The account number was typed for this one payment, so it decides between two units of one tenant.
    const byAccount = fits.filter((fit) => fit.reason === 'account')
    const best = byAccount.length > 0 ? byAccount : fits
    if (best.length > 0) return best.length === 1 ? best[0] : undefined
  }
  return undefined
}

/** Remember who paid, so their next message finds the tenant by itself. */
export function learnPayer(tenancy: Tenancy, message: MpesaMessage): Tenancy {
  const { sender: name, phone } = message
  const known = people(tenancy).some(
    (person) => shared(person.name, name) > 0 && (!phone || (person.phone && couldMatch(phone, person.phone))),
  )
  return known ? tenancy : { ...tenancy, payers: [...tenancy.payers, { name, ...(phone && { phone }) }] }
}
