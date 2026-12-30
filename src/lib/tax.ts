/**
 * Kenya's Monthly Rental Income tax, from KRA's "Overview of Monthly Rental Income Tax" brochure for 2026/27:
 * https://www.kra.go.ke/images/publications/MRI-Brochure-2026_compressed.pdf
 * It covers residents letting homes. The housing levy comes from the Affordable Housing Act, 2024.
 */
export const TAX = {
  rate: 0.075,
  levy: 0.015,
  /** Rent in a year, in cents. Outside these limits the monthly tax does not apply. */
  from: 288_000_00,
  to: 15_000_000_00,
  dueDay: 20,
  source: 'https://www.kra.go.ke/images/publications/MRI-Brochure-2026_compressed.pdf',
}

export const taxOn = (rentReceived: number) => ({
  tax: Math.round(rentReceived * TAX.rate),
  levy: Math.round(rentReceived * TAX.levy),
})
