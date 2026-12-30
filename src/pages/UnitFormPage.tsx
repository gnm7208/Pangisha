import { useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { BackLink } from '../components/BackLink'
import { Button, secondary } from '../components/Button'
import { ConfirmButton } from '../components/ConfirmButton'
import { Field } from '../components/Field'
import { page } from '../components/Layout'
import { useForm, type Errors } from '../components/useForm'
import { changeBook, useBook } from '../hooks/useBook'
import { useTitle } from '../hooks/useTitle'
import {
  changeRent, currentTenancy, newId, removeTenancy, removeUnit, rentIn, saveTenancy, saveUnit, type Tenancy, type Unit,
} from '../lib/book'
import { isMonth, monthKey } from '../lib/dates'
import { moneyInput, parseMoney } from '../lib/money'
import { parsePhone, showPhone } from '../lib/phone'

type Read = (name: string) => string

/** The tenant's part of the form. Returns what is wrong, or the tenancy. */
function readTenancy(read: Read, unitId: string, old: Tenancy | undefined, month: string): Errors | Tenancy {
  const name = read('tenant')
  const phone = read('phone') ? parsePhone(read('phone')) : ''
  const rent = parseMoney(read('rent'))
  const deposit = read('deposit') ? parseMoney(read('deposit')) : 0
  const owed = read('opening') ? parseMoney(read('opening')) : 0
  const firstMonth = read('firstMonth')
  const errors: Errors = {
    tenant: name ? undefined : 'Enter the tenant’s name.',
    phone: phone === undefined ? 'Enter a Kenyan mobile number, such as 0722 111 222.' : undefined,
    rent: rent === undefined ? 'Enter the rent for a month, such as 12,000.' : undefined,
    firstMonth: isMonth(firstMonth) ? undefined : 'Choose the first month to charge rent for.',
    deposit: deposit === undefined ? 'Enter an amount, or leave this empty.' : undefined,
    opening: owed === undefined ? 'Enter an amount, or leave this empty.' : undefined,
  }
  if (Object.values(errors).some(Boolean) || rent === undefined) return errors
  const tenancy: Tenancy = {
    payers: [],
    rents: [{ from: firstMonth, amount: rent }],
    ...old,
    id: old?.id ?? newId(),
    unitId,
    name,
    phone: phone ?? '',
    firstMonth,
    deposit: deposit ?? 0,
    opening: read('ahead') ? -(owed ?? 0) : (owed ?? 0),
  }
  if (!old) return tenancy
  // An earlier start is charged at the first rent. A new amount starts in the month that was chosen.
  const from = read('rentFrom')
  return rent === rentIn(old, month) ? tenancy : changeRent(tenancy, isMonth(from) ? from : month, rent)
}

const isTenancy = (value: Errors | Tenancy): value is Tenancy => Array.isArray(value.rents)

export function UnitFormPage() {
  const { unitId } = useParams()
  const book = useBook()
  const navigate = useNavigate()
  const [month] = useState(() => monthKey(new Date()))
  const again = useRef(false)
  const [added, setAdded] = useState<Unit>()
  const unit = book.units.find((item) => item.id === unitId)
  const old = unit && currentTenancy(book, unit.id)
  const [occupied, setOccupied] = useState(true)
  const [rentChanged, setRentChanged] = useState(false)
  useTitle(unit ? `Change ${unit.name}` : 'Add a house')

  const { errors, onSubmit } = useForm((read) => {
    const name = read('name')
    const building = read('building')
    const taken = book.units.some(
      (item) => item.id !== unit?.id && item.building === building && item.name.toLowerCase() === name.toLowerCase(),
    )
    const found: Errors = {
      name: !name ? 'Enter a name or number for the house.' : taken ? 'You already have a house with this name.' : undefined,
    }
    const next: Unit = { id: unit?.id ?? newId(), building, name }
    const tenancy = occupied ? readTenancy(read, next.id, old, month) : undefined
    if (tenancy && !isTenancy(tenancy)) Object.assign(found, tenancy)
    if (Object.values(found).some(Boolean)) return found
    changeBook((current) => {
      const saved = saveUnit(current, next)
      return tenancy && isTenancy(tenancy) ? saveTenancy(saved, tenancy) : saved
    })
    if (again.current) {
      setAdded(next)
      window.scrollTo(0, 0)
    } else navigate(`/unit/${next.id}`)
    return undefined
  })

  if (unitId && !unit) return <Navigate to="/" replace />
  const building = unit?.building ?? added?.building ?? book.units.at(-1)?.building ?? ''
  const buildings = [...new Set(book.units.map((item) => item.building).filter(Boolean))]

  return (
    <main className={page}>
      <BackLink to={unit ? `/unit/${unit.id}` : '/'}>{unit ? unit.name : 'Rent'}</BackLink>
      <h1 className="mt-3 text-4xl font-extrabold">{unit ? `Change ${unit.name}` : 'Add a house'}</h1>
      {added && <p role="status" className="mt-3 rounded-xl bg-good-bg px-4 py-3 font-medium text-good">{added.name} is saved. Add the next one.</p>}
      <form key={added?.id ?? unit?.id ?? 'new'} onSubmit={onSubmit} noValidate className="mt-6 max-w-xl space-y-5">
        <Field label="Building or plot" hint="Leave it empty if you have only one." name="building" defaultValue={building} list="buildings" autoComplete="off" />
        <datalist id="buildings">{buildings.map((name) => <option key={name} value={name} />)}</datalist>
        <Field
          label="House name or number"
          hint="What tenants would type as the Paybill account, such as B4."
          name="name"
          defaultValue={unit?.name}
          error={errors.name}
          autoComplete="off"
          required
        />

        {!old && (
          <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
            <input
              type="checkbox"
              checked={occupied}
              onChange={(event) => setOccupied(event.target.checked)}
              className="size-6 accent-accent"
            />
            Someone lives here
          </label>
        )}

        {occupied && (
          <fieldset className="space-y-5 border-t border-line pt-5">
            <legend className="float-left mb-4 w-full text-2xl font-bold">Tenant</legend>
            <Field label="Name" hint="As it shows on their M-PESA messages." name="tenant" defaultValue={old?.name} error={errors.tenant} autoComplete="off" required />
            <Field label="Phone number" hint="Used to find their payments and send reminders." name="phone" type="tel" defaultValue={old ? showPhone(old.phone) : ''} error={errors.phone} autoComplete="off" />
            <Field
              label="Rent for a month (KSh)"
              name="rent"
              inputMode="decimal"
              defaultValue={old && moneyInput(rentIn(old, month))}
              onChange={(event) => setRentChanged(Boolean(old) && parseMoney(event.target.value) !== rentIn(old!, month))}
              error={errors.rent}
              autoComplete="off"
              required
            />
            {rentChanged && <Field label="New rent starts in" hint="Months before this keep the old rent." name="rentFrom" type="month" defaultValue={month} />}
            <Field label="First month to charge" name="firstMonth" type="month" defaultValue={old?.firstMonth ?? month} error={errors.firstMonth} required />
            <Field label="Deposit you hold (KSh)" name="deposit" inputMode="decimal" defaultValue={old && moneyInput(old.deposit)} error={errors.deposit} autoComplete="off" />
            <Field
              label="Balance from before that month (KSh)"
              hint="Only if you are moving over from a paper book."
              name="opening"
              inputMode="decimal"
              defaultValue={old && moneyInput(Math.abs(old.opening))}
              error={errors.opening}
              autoComplete="off"
            />
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="checkbox" name="ahead" defaultChecked={Boolean(old && old.opening < 0)} className="size-6 accent-accent" />
              That balance is money the tenant paid ahead
            </label>
          </fieldset>
        )}

        <div className="flex flex-wrap gap-3 pt-2">
          <Button type="submit" onClick={() => { again.current = false }}>Save</Button>
          {!unit && <button type="submit" onClick={() => { again.current = true }} className={secondary}>Save and add another</button>}
        </div>
      </form>

      {unit && (
        <section className="mt-12 max-w-xl border-t border-line pt-6">
          <h2 className="text-2xl font-bold">Delete</h2>
          <p className="mt-1 text-muted">Only for mistakes. If the tenant has left, use Move out on the house’s page, which keeps the records.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {old && (
              <ConfirmButton
                label="Delete this tenant"
                title={`Delete ${old.name}?`}
                text="Their payments and bills are deleted too. This cannot be undone."
                confirm="Delete tenant"
                onConfirm={() => {
                  changeBook((current) => removeTenancy(current, old.id))
                  navigate(`/unit/${unit.id}`)
                }}
              />
            )}
            <ConfirmButton
              label="Delete this house"
              title={`Delete ${unit.name}?`}
              text="Every tenant, payment and bill recorded for this house is deleted too. This cannot be undone."
              confirm="Delete house"
              onConfirm={() => {
                navigate('/')
                changeBook((current) => removeUnit(current, unit.id))
              }}
            />
          </div>
        </section>
      )}
    </main>
  )
}
