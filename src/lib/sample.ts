import { addPayments, emptyBook, saveReadings, type Book, type Payment, type Tenancy } from './book'
import { addMonths, dayKey, monthKey } from './dates'

/** Made-up tenants, so someone can look around before typing in their own. */
export function sampleBook(now: Date): Book {
  const month = monthKey(now)
  const first = addMonths(month, -3)
  const people = [
    ['A1', 'Grace Wanjiru', 12_000_00, 4],
    ['A2', 'Brian Otieno', 12_000_00, 3.5],
    ['A3', 'Mary Kadzo', 12_000_00, 4],
    ['A4', '', 12_000_00, 0],
    ['B1', 'Hassan Ali', 15_000_00, 4],
    ['B2', 'Faith Mutua', 15_000_00, 2],
    ['B3', 'Peter Kamau', 15_000_00, 4],
    ['B4', 'Joyce Akinyi', 15_000_00, 3],
  ] as const
  const units = people.map(([name]) => ({ id: `sample-${name}`, building: 'Baraka Flats', name }))
  const living = people.filter(([, tenant]) => tenant !== '')
  const tenancies: Tenancy[] = living.map(([name, tenant, amount]) => ({
    id: `sample-tenant-${name}`,
    unitId: `sample-${name}`,
    name: tenant,
    phone: '',
    firstMonth: first,
    rents: [{ from: first, amount }],
    deposit: amount,
    opening: 0,
    payers: [],
  }))
  const payments: Payment[] = living.flatMap(([name, , amount, paid]) =>
    Array.from({ length: Math.ceil(paid) }, (_, index) => {
      const paidMonth = addMonths(first, index)
      return {
        id: `sample-payment-${name}-${index}`,
        tenancyId: `sample-tenant-${name}`,
        amount: Math.min(1, paid - index) * amount,
        // Never later than today, even on the first of the month.
        day: paidMonth === month ? dayKey(new Date(now.getFullYear(), now.getMonth(), Math.min(3, now.getDate()))) : `${paidMonth}-03`,
        method: 'mpesa' as const,
      }
    }),
  )
  const book = addPayments({ ...emptyBook, units, tenancies }, payments)
  const readings = (start: number, step: number) =>
    Object.fromEntries(living.map(([name], index) => [`sample-${name}`, start + index * 7 + step]))
  return saveReadings(saveReadings(book, addMonths(month, -2), readings(100, 0), 150_00), addMonths(month, -1), readings(100, 0), 150_00)
}
