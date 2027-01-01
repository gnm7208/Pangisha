# Pangisha

The rent book for small landlords in Kenya. "Pangisha" is Swahili for "rent out".

**Use it at [pangisha-mu.vercel.app](https://pangisha-mu.vercel.app).** Choose "Look around with sample tenants" to try it.

Paste your M-PESA messages and Pangisha finds the tenant for each payment, keeps every balance, and shows who has not paid.
It works without internet, and nothing leaves the phone.

## What it does

- **Buildings at a glance.** Each house is a window that lights up when its rent is paid.
- **M-PESA matching.** Finds tenants by phone number, name or Paybill account. M-PESA has hidden the middle digits of senders'
  numbers since March 2026, so a partly hidden number also needs a matching name. Senders you choose by hand are remembered.
- **Water bills** from meter readings.
- **Reminders and receipts** in English or Swahili, opened in WhatsApp or SMS for you to send.
- **Rent changes, extra charges, deposits and moving out**, with the full record kept.
- **Monthly report** with an estimate of rental income tax from KRA's 2026/27 guide, and a spreadsheet of every payment.
- **Backups** you save yourself.

## A second look

**Settings → Look → Blueprint** redraws the app as a building plan in white lines on blue, with paid rooms hatched in. The classic look stays the one
you start with, and you can change back at any time. Both looks work in light and dark, and only the drawing changes.

The second look is all in `src/looks.css`, under `[data-look]` on the `<html>` element. It was designed with Google Stitch.

## Run it

```bash
npm install
npm run dev
```

`npm test`, `npm run lint` and `npm run build` are the same checks that run on GitHub.

## How it is built

React, TypeScript, Vite and Tailwind. There is no server: the book is in the browser's local storage, and a service worker keeps
the app itself on the device. See [CLAUDE.md](CLAUDE.md) for the layout and rules, and [ROADMAP.md](ROADMAP.md) for what is next.

## Limits

- The book is on one device. Clearing the browser's data deletes it, so save backups.
- The M-PESA wording was taken from known messages and news reports of the March 2026 change. A message it cannot read is shown to
  you, never dropped.
- The tax figure is an estimate, not advice.

## Licence

[MIT](LICENSE)
