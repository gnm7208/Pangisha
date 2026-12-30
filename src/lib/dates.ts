/** Days are "2026-03-24" and months "2026-03", in the phone's own time zone, so plain text sorts them. */
const two = (value: number) => String(value).padStart(2, '0')

export const monthKey = (date: Date): string => `${date.getFullYear()}-${two(date.getMonth() + 1)}`
export const dayKey = (date: Date): string => `${monthKey(date)}-${two(date.getDate())}`
export const monthOf = (day: string): string => day.slice(0, 7)

export const isMonth = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)

export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  return dayKey(new Date(year, month - 1, day)) === value
}

export function addMonths(month: string, count: number): string {
  const [year, number] = month.split('-').map(Number)
  return monthKey(new Date(year, number - 1 + count, 1))
}

/** Every month from the first to the last, both included. */
export function monthsBetween(first: string, last: string): string[] {
  const months: string[] = []
  for (let month = first; month <= last; month = addMonths(month, 1)) months.push(month)
  return months
}

const asDate = (key: string) => {
  const [year, month, day = 1] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export const monthName = (month: string): string =>
  asDate(month).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
export const shortMonth = (month: string): string => asDate(month).toLocaleDateString('en-GB', { month: 'short' })
export const dayName = (day: string): string =>
  asDate(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
