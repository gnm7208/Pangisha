# Pangisha

Offline rent book for small landlords in Kenya. React, TypeScript, Vite, Tailwind 4. No backend.

## Commands

`npm run dev`, `npm test`, `npm run lint`, `npm run build`

## Layout

- `src/lib/book.ts`: the saved data, its cleaning, and every change to it
- `src/lib/ledger.ts`: bills, balances and reports, all worked out from the book and never stored
- `src/lib/mpesa.ts`: reads pasted messages. Knows nothing about tenants
- `src/lib/match.ts`: finds the tenancy for a message
- `src/lib/tax.ts`: KRA rates, with their source
- `src/lib/store.ts`: the only code that touches localStorage
- `src/hooks/useBook.ts`: `changeBook` is the one way pages save
- `src/pages/`, `src/components/`: screens
- `src/sw.template.js`: turned into `dist/sw.js` by the plugin in `vite.config.ts`

## Rules

- Money is whole cents. Days are `2026-03-24` and months `2026-03`, in local time.
- Rent is not stored as charges. It comes from `rents`, so a change never rewrites past months.
- Payments settle the oldest bill first, and rent before water within a month. The tax report depends on this.
- A partly hidden number never matches without a name, and two possible tenants means no match.
- An M-PESA code can be in the book only once. A message that cannot be read must be shown, not dropped.
- Saved data is read through `cleanBook` and `cleanSettings`. Extend them with any new field and keep old backups readable.
- The colours are chosen twice, in `index.html` before the first paint and in `src/lib/theme.ts`. Keep them the same.
- Nothing is sent for the landlord. Links open WhatsApp or SMS with the text ready.
- Do not change the tax rates without a KRA source.
