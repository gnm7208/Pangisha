import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'
import { bookStore } from './hooks/useBook'
import { emptyBook } from './lib/book'
import { dayKey } from './lib/dates'
import { settingsStore } from './lib/settings'

const open = (path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

afterEach(() => {
  vi.restoreAllMocks()
  bookStore.update(() => emptyBook)
})

it('adds a house, finds its tenant from an M-PESA message and marks the rent paid', async () => {
  const user = userEvent.setup()
  open()
  await user.click(screen.getByRole('link', { name: 'Add your first house' }))
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByLabelText('House name or number')).toHaveFocus()
  await user.type(screen.getByLabelText('House name or number'), 'A1')
  await user.type(screen.getByLabelText('Name'), 'Grace Wanjiru')
  await user.type(screen.getByLabelText('Phone number'), '0712345671')
  await user.type(screen.getByLabelText('Rent for a month (KSh)'), '12,000')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('heading', { name: 'Grace Wanjiru' })).toBeInTheDocument()

  await user.click(screen.getByRole('link', { name: 'M-PESA' }))
  const [year, month, day] = dayKey(new Date()).split('-').map(Number)
  await user.click(screen.getByLabelText('Messages'))
  await user.paste(
    `TCO7A1B2C3 Confirmed. You have received Ksh12,000.00 from GRACE WANJIRU 0712***671 on ${day}/${month}/${year} at 2:30 PM.`,
  )
  await user.click(screen.getByRole('button', { name: 'Find the tenants' }))
  expect(screen.getByText('Same name, and the digits that show agree')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Save 1 payment' }))

  await user.click(screen.getByRole('link', { name: 'Rent' }))
  expect(within(screen.getByRole('region', { name: 'Homes' })).getByRole('link', { name: /A1\s*Paid/ })).toBeInTheDocument()
  expect(screen.getByText('Nobody. Every tenant is paid up.')).toBeInTheDocument()
})

it('warns when the browser will not save', async () => {
  const user = userEvent.setup()
  open()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('full')
  })
  await user.click(screen.getByRole('button', { name: 'Look around with sample tenants' }))
  expect(screen.getByRole('alert')).toHaveTextContent('would not save the last change')
  expect(screen.getByRole('region', { name: 'Baraka Flats' })).toBeInTheDocument()
})

it('puts on the second look, keeps it, and takes it off again', async () => {
  const user = userEvent.setup()
  open('/settings')
  expect(screen.getByRole('radio', { name: 'Classic' })).toBeChecked()
  await user.click(screen.getByRole('radio', { name: 'Blueprint' }))
  expect(document.documentElement.dataset.look).toBe('blueprint')
  expect(settingsStore.get().look).toBe('blueprint')
  await user.click(screen.getByRole('radio', { name: 'Classic' }))
  expect(document.documentElement.dataset.look).toBe('classic')
})
