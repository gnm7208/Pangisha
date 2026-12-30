import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../components/Button'
import { box, Field } from '../components/Field'
import { page } from '../components/Layout'
import { changeBook, useBook } from '../hooks/useBook'
import { useNow } from '../hooks/useNow'
import { useTitle } from '../hooks/useTitle'
import { latestReading, saveReadings, tenancyIn } from '../lib/book'
import { isMonth, monthKey, monthName } from '../lib/dates'
import { ksh, moneyInput, parseMoney } from '../lib/money'
import { changeSettings, useSettings } from '../lib/settings'

const readNumber = (text: string): number | undefined =>
  /^\d{1,9}(\.\d{1,3})?$/.test(text.trim()) ? Number(text) : undefined

function Meters({ month }: { month: string }) {
  const book = useBook()
  const settings = useSettings()
  const [rate, setRate] = useState(moneyInput(settings.waterRate))
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      book.readings.filter((reading) => reading.month === month).map((reading) => [reading.unitId, String(reading.value)]),
    ),
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState(false)
  const price = parseMoney(rate)
  const units = [...book.units].sort((a, b) =>
    `${a.building} ${a.name}`.localeCompare(`${b.building} ${b.name}`, 'en', { numeric: true }),
  )

  function submit(event: React.SyntheticEvent) {
    event.preventDefault()
    const found: Record<string, string> = {}
    const read: Record<string, number> = {}
    if (!price) found.rate = 'Enter the price of one unit of water.'
    for (const unit of units) {
      const text = values[unit.id]?.trim()
      if (!text) continue
      const value = readNumber(text)
      const previous = latestReading(book, unit.id, month)
      if (value === undefined) found[unit.id] = 'Enter the number on the meter.'
      else if (previous && value < previous.value) found[unit.id] = `This is below the last reading, ${previous.value}.`
      else read[unit.id] = value
    }
    setErrors(found)
    setSaved(false)
    if (Object.keys(found).length > 0 || !price) return
    changeSettings({ waterRate: price })
    changeBook((current) => saveReadings(current, month, read, price))
    setSaved(true)
  }

  return (
    <form onSubmit={submit} noValidate className="mt-6">
      <div className="max-w-xs">
        <Field label="Price of one unit (KSh)" inputMode="decimal" value={rate} onChange={(event) => setRate(event.target.value)} error={errors.rate} autoComplete="off" />
      </div>
      <ul className="mt-6 divide-y divide-line border-y border-line">
        {units.map((unit) => {
          const previous = latestReading(book, unit.id, month)
          const value = readNumber(values[unit.id] ?? '')
          const used = previous && value !== undefined ? value - previous.value : undefined
          const tenancy = tenancyIn(book, unit.id, month)
          return (
            <li key={unit.id} className="grid grid-cols-[1fr_8.5rem] items-center gap-x-4 gap-y-1 py-3">
              <label htmlFor={`meter-${unit.id}`} className="min-w-0">
                <span className="block text-lg font-semibold">{unit.name}</span>
                <span className="block truncate text-muted">{tenancy?.name ?? 'Empty'}</span>
                <span className="block text-sm text-muted">{previous ? `Last reading ${previous.value}` : 'First reading, nothing billed yet'}</span>
              </label>
              <div>
                <input
                  id={`meter-${unit.id}`}
                  inputMode="decimal"
                  autoComplete="off"
                  value={values[unit.id] ?? ''}
                  onChange={(event) => {
                    setSaved(false)
                    setValues({ ...values, [unit.id]: event.target.value })
                  }}
                  aria-invalid={Boolean(errors[unit.id])}
                  aria-describedby={`meter-${unit.id}-note`}
                  className={`${box} text-right`}
                />
                <p id={`meter-${unit.id}-note`} className="mt-1 text-right text-sm text-muted">
                  {used !== undefined && used >= 0 && price && tenancy ? ksh(Math.round(used * price)) : ' '}
                </p>
              </div>
              {errors[unit.id] && <p role="alert" className="col-span-2 font-medium text-bad">{errors[unit.id]}</p>}
            </li>
          )
        })}
      </ul>
      {saved && <p role="status" className="mt-4 rounded-xl bg-good-bg px-4 py-3 font-medium text-good">Saved. The water is on each tenant’s bill for {monthName(month)}.</p>}
      <Button type="submit" className="mt-5">Save readings</Button>
    </form>
  )
}

export function WaterPage() {
  useTitle('Water')
  const book = useBook()
  const thisMonth = monthKey(useNow())
  const [month, setMonth] = useState(thisMonth)
  return (
    <main className={page}>
      <h1 className="text-4xl font-extrabold">Water meters</h1>
      <p className="mt-2 max-w-xl text-lg text-muted">Type what each meter shows. The bill is worked out from the reading before it.</p>
      {book.units.length === 0 ? (
        <p className="mt-4"><Link to="/unit/new" className="font-semibold text-accent-text underline">Add a house first</Link></p>
      ) : (
        <>
          <div className="mt-6 max-w-xs">
            <Field label="Month" type="month" value={month} max={thisMonth} onChange={(event) => isMonth(event.target.value) && event.target.value <= thisMonth && setMonth(event.target.value)} />
          </div>
          <Meters key={month} month={month} />
        </>
      )}
    </main>
  )
}
