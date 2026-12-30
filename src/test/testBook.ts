import { emptyBook, type Book, type Tenancy } from '../lib/book'

export const tenancy = (change: Partial<Tenancy> = {}): Tenancy => ({
  id: 't1',
  unitId: 'u1',
  name: 'Grace Wanjiru',
  phone: '254712345671',
  firstMonth: '2026-01',
  rents: [{ from: '2026-01', amount: 10_000_00 }],
  deposit: 0,
  opening: 0,
  payers: [],
  ...change,
})

export const book = (change: Partial<Book> = {}): Book => ({
  ...emptyBook,
  units: [
    { id: 'u1', building: 'Baraka Flats', name: 'A1' },
    { id: 'u2', building: 'Baraka Flats', name: 'A2' },
  ],
  tenancies: [tenancy()],
  ...change,
})
