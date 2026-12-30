import { isDay } from './dates'
import { parseMoney } from './money'
import { readDigits, type PhoneDigits } from './phone'

export interface MpesaMessage {
  code: string
  /** Cents. */
  amount: number
  day: string
  sender: string
  phone?: PhoneDigits
  /** What the tenant typed as the account number when paying to a Paybill. */
  account?: string
}

export interface MpesaResult {
  messages: MpesaMessage[]
  /** Messages about money coming in that could not be read. Shown, never dropped in silence. */
  unread: string[]
}

const NEW_MESSAGE = /(?=\b[A-Z0-9]{10}\s+Confirmed)/i
const CODE = /^([A-Z0-9]{10})\s+Confirmed/i
const MONEY = String.raw`(?:Kshs?|KES)\.?\s*(\d[\d,]*(?:\.\d{1,2})?)`
const AMOUNT = new RegExp(String.raw`received\s+${MONEY}|${MONEY}\s+received`, 'i')
const DATE = /\bon\s+(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/i
const PHONE = String.raw`(?:\+?254|0)\d{9}|\+?\d{3,6}[*x•]+\d{0,6}`
const SENDER = new RegExp(String.raw`\bfrom\s+(.{2,60}?)(?:\s+(${PHONE}))?\s*\.?\s+on\s+\d`, 'i')
const ACCOUNT = /\bAccount\s+(?:Number|No\.?)\s*:?\s*(.{1,40}?)\s*(?:\.|$|New\b)/i

function readDay(text: string): string | undefined {
  const parts = DATE.exec(text)
  if (!parts) return undefined
  const [, day, month, year] = parts
  const key = `${year.length === 2 ? `20${year}` : year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  return isDay(key) ? key : undefined
}

const tidyName = (name: string) =>
  name
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')

/** Read any number of M-PESA messages pasted together. Money going out is ignored. */
export function readMpesa(text: string): MpesaResult {
  const messages = new Map<string, MpesaMessage>()
  const unread: string[] = []
  for (const part of text.replace(/\s+/g, ' ').split(NEW_MESSAGE)) {
    const message = part.trim()
    const code = CODE.exec(message)?.[1].toUpperCase()
    if (!code || !/\breceived\b/i.test(message)) continue
    const found = AMOUNT.exec(message)
    const amount = found ? parseMoney(found[1] ?? found[2]) : undefined
    const day = readDay(message)
    const sender = SENDER.exec(message)
    if (!amount || !day || !sender) {
      unread.push(message)
      continue
    }
    if (messages.has(code)) continue
    const phone = sender[2] ? readDigits(sender[2]) : undefined
    const account = ACCOUNT.exec(message)?.[1]
    messages.set(code, {
      code,
      amount,
      day,
      sender: tidyName(sender[1]),
      ...(phone && { phone }),
      ...(account && { account }),
    })
  }
  return { messages: [...messages.values()], unread }
}
