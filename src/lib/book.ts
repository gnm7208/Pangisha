import { isDay, isMonth } from './dates'
import { isRecord, parseJson } from './json'
import { parsePhone, type PhoneDigits } from './phone'

/** One house, room or shop that is let out. */
export interface Unit {
  id: string
  building: string
  name: string
}

/** Someone who has paid for a tenant before, such as a spouse or a second line. */
export interface Payer {
  name: string
  phone?: PhoneDigits
}

export interface Tenancy {
  id: string
  unitId: string
  name: string
  /** 2547XXXXXXXX, or empty when it is not known. */
  phone: string
  firstMonth: string
  /** The last month charged. Missing while the tenant still lives there. */
  lastMonth?: string
  /** Oldest first. Raising the rent adds a step, so past months keep their old rent. */
  rents: { from: string; amount: number }[]
  deposit: number
  /** Owed from before the book was started. Below zero when the tenant had paid ahead. */
  opening: number
  payers: Payer[]
}

export interface Charge {
  id: string
  tenancyId: string
  month: string
  kind: 'water' | 'other'
  amount: number
  note: string
}

export interface Reading {
  unitId: string
  month: string
  value: number
  /** Cents for each unit of water, kept so an old bill does not change with the price. */
  rate: number
}

export type Method = 'mpesa' | 'cash' | 'bank'

export interface Payment {
  id: string
  tenancyId: string
  amount: number
  day: string
  method: Method
  /** The M-PESA code. No two payments may share one. */
  code?: string
  note?: string
}

export interface Book {
  version: 1
  units: Unit[]
  tenancies: Tenancy[]
  charges: Charge[]
  readings: Reading[]
  payments: Payment[]
}

export const emptyBook: Book = { version: 1, units: [], tenancies: [], charges: [], readings: [], payments: [] }

const isText = (value: unknown): value is string => typeof value === 'string' && value !== ''
const isAmount = (value: unknown): value is number => Number.isSafeInteger(value)
const isPositive = (value: unknown): value is number => isAmount(value) && value > 0
const text = (value: unknown): string => (typeof value === 'string' ? value : '')

function list<T>(value: unknown, clean: (item: Record<string, unknown>) => T | undefined): T[] {
  if (!Array.isArray(value)) return []
  return value.filter(isRecord).map(clean).filter((item) => item !== undefined)
}

function cleanPayer(item: Record<string, unknown>): Payer | undefined {
  if (!isText(item.name)) return undefined
  const phone = isRecord(item.phone) && isText(item.phone.lead)
    ? { lead: item.phone.lead, tail: text(item.phone.tail) }
    : undefined
  return { name: item.name, ...(phone && { phone }) }
}

function cleanTenancy(item: Record<string, unknown>): Tenancy | undefined {
  const { id, unitId, name, firstMonth, lastMonth } = item
  if (!isText(id) || !isText(unitId) || !isText(name) || !isMonth(firstMonth)) return undefined
  const rents = list(item.rents, ({ from, amount }) =>
    isMonth(from) && isAmount(amount) && amount >= 0 ? { from, amount } : undefined,
  ).sort((a, b) => a.from.localeCompare(b.from))
  if (rents.length === 0) return undefined
  return {
    id,
    unitId,
    name,
    phone: parsePhone(text(item.phone)) ?? '',
    firstMonth,
    ...(isMonth(lastMonth) && { lastMonth }),
    rents,
    deposit: isPositive(item.deposit) ? item.deposit : 0,
    opening: isAmount(item.opening) ? item.opening : 0,
    payers: list(item.payers, cleanPayer),
  }
}

/** Keep what makes sense from a saved or restored book, and drop the rest. */
export function cleanBook(value: unknown): Book {
  if (!isRecord(value) || value.version !== 1) return emptyBook
  const units = list(value.units, ({ id, building, name }) =>
    isText(id) && isText(name) ? { id, building: text(building), name } : undefined,
  )
  const unitIds = new Set(units.map((unit) => unit.id))
  const tenancies = list(value.tenancies, cleanTenancy).filter((tenancy) => unitIds.has(tenancy.unitId))
  const tenancyIds = new Set(tenancies.map((tenancy) => tenancy.id))
  return {
    version: 1,
    units,
    tenancies,
    charges: list(value.charges, ({ id, tenancyId, month, kind, amount, note }) =>
      isText(id) && isText(tenancyId) && tenancyIds.has(tenancyId) && isMonth(month) && isPositive(amount)
        ? { id, tenancyId, month, kind: kind === 'water' ? ('water' as const) : ('other' as const), amount, note: text(note) }
        : undefined,
    ),
    readings: list(value.readings, ({ unitId, month, value: reading, rate }) =>
      isText(unitId) && unitIds.has(unitId) && isMonth(month) && typeof reading === 'number' && reading >= 0
        ? { unitId, month, value: reading, rate: isPositive(rate) ? rate : 0 }
        : undefined,
    ),
    payments: list(value.payments, ({ id, tenancyId, amount, day, method, code, note }) =>
      isText(id) && isText(tenancyId) && tenancyIds.has(tenancyId) && isPositive(amount) && isDay(day)
        ? {
            id,
            tenancyId,
            amount,
            day,
            method: method === 'mpesa' || method === 'bank' ? method : ('cash' as const),
            ...(isText(code) && { code }),
            ...(isText(note) && { note }),
          }
        : undefined,
    ),
  }
}

export const parseBook = (raw: string | null): Book => cleanBook(parseJson(raw))

export const newId = (): string => crypto.randomUUID()

export const currentTenancy = (book: Book, unitId: string): Tenancy | undefined =>
  book.tenancies.find((tenancy) => tenancy.unitId === unitId && !tenancy.lastMonth)

/** The tenant living in a unit during a month, for a water bill. The newest one wins in a month of moving. */
export const tenancyIn = (book: Book, unitId: string, month: string): Tenancy | undefined =>
  book.tenancies.findLast(
    (tenancy) =>
      tenancy.unitId === unitId && tenancy.firstMonth <= month && (!tenancy.lastMonth || month <= tenancy.lastMonth),
  )

const swap = <T extends { id: string }>(items: T[], next: T): T[] =>
  items.some((item) => item.id === next.id)
    ? items.map((item) => (item.id === next.id ? next : item))
    : [...items, next]

export const saveUnit = (book: Book, unit: Unit): Book => ({ ...book, units: swap(book.units, unit) })
export const saveTenancy = (book: Book, tenancy: Tenancy): Book => ({
  ...book,
  tenancies: swap(book.tenancies, tenancy),
})
export const saveCharge = (book: Book, charge: Charge): Book => ({ ...book, charges: swap(book.charges, charge) })

/** Payments whose M-PESA code is already in the book are left out. */
export function addPayments(book: Book, payments: Payment[]): Book {
  const codes = new Set(book.payments.map((payment) => payment.code))
  return { ...book, payments: [...book.payments, ...payments.filter(({ code }) => !code || !codes.has(code))] }
}

export const removePayment = (book: Book, id: string): Book => ({
  ...book,
  payments: book.payments.filter((payment) => payment.id !== id),
})
export const removeCharge = (book: Book, id: string): Book => ({
  ...book,
  charges: book.charges.filter((charge) => charge.id !== id),
})

/** Take a tenancy out with everything recorded under it. */
export const removeTenancy = (book: Book, id: string): Book => ({
  ...book,
  tenancies: book.tenancies.filter((tenancy) => tenancy.id !== id),
  charges: book.charges.filter((charge) => charge.tenancyId !== id),
  payments: book.payments.filter((payment) => payment.tenancyId !== id),
})

export function removeUnit(book: Book, id: string): Book {
  const without = book.tenancies
    .filter((tenancy) => tenancy.unitId === id)
    .reduce((next, tenancy) => removeTenancy(next, tenancy.id), book)
  return {
    ...without,
    units: without.units.filter((unit) => unit.id !== id),
    readings: without.readings.filter((reading) => reading.unitId !== id),
  }
}

/** The rent for a month: the newest step that has started by then. */
export const rentIn = (tenancy: Tenancy, month: string): number =>
  (tenancy.rents.findLast((step) => step.from <= month) ?? tenancy.rents[0]).amount

/** Change the rent from a month on. Later steps are replaced, earlier months keep what they had. */
export function changeRent(tenancy: Tenancy, from: string, amount: number): Tenancy {
  const start = from < tenancy.firstMonth ? tenancy.firstMonth : from
  const before = tenancy.rents.filter((step) => step.from < start)
  if (before.at(-1)?.amount === amount) return { ...tenancy, rents: before }
  return { ...tenancy, rents: [...before, { from: start, amount }] }
}

export const latestReading = (book: Book, unitId: string, before: string): Reading | undefined =>
  book.readings
    .filter((reading) => reading.unitId === unitId && reading.month < before)
    .sort((a, b) => a.month.localeCompare(b.month))
    .at(-1)

const waterId = (unitId: string, month: string) => `water:${unitId}:${month}`

/** Rewrite one month's water bill from the meter. The first reading of a meter only sets the start. */
function billWater(book: Book, unitId: string, month: string): Book {
  const cleared = removeCharge(book, waterId(unitId, month))
  const reading = book.readings.find((item) => item.unitId === unitId && item.month === month)
  const previous = latestReading(book, unitId, month)
  const tenancy = tenancyIn(book, unitId, month)
  if (!reading || !previous || !tenancy) return cleared
  const used = reading.value - previous.value
  const amount = Math.round(used * reading.rate)
  if (amount <= 0) return cleared
  return saveCharge(cleared, {
    id: waterId(unitId, month),
    tenancyId: tenancy.id,
    month,
    kind: 'water',
    amount,
    note: `${previous.value} to ${reading.value}`,
  })
}

/** Save a month's meter readings and work out the bills, including the next bill if it was already read. */
export function saveReadings(book: Book, month: string, values: Record<string, number>, rate: number): Book {
  const unitIds = Object.keys(values)
  const readings = [
    ...book.readings.filter((reading) => reading.month !== month || !unitIds.includes(reading.unitId)),
    ...unitIds.map((unitId) => ({ unitId, month, value: values[unitId], rate })),
  ]
  return unitIds.reduce((next, unitId) => {
    const later = readings
      .filter((reading) => reading.unitId === unitId && reading.month > month)
      .map((reading) => reading.month)
      .sort()[0]
    const billed = billWater(next, unitId, month)
    return later ? billWater(billed, unitId, later) : billed
  }, { ...book, readings })
}

/** End a tenancy. Rent stops after the last month. */
export const moveOut = (tenancy: Tenancy, lastMonth: string): Tenancy => ({
  ...tenancy,
  lastMonth: lastMonth < tenancy.firstMonth ? tenancy.firstMonth : lastMonth,
})
