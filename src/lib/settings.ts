import { isRecord, parseJson } from './json'
import { createStore } from './store'

export type Theme = 'system' | 'light' | 'dark'
export type Language = 'en' | 'sw'

export interface Settings {
  theme: Theme
  /** The day of the month rent is due by. */
  dueDay: number
  /** Cents for each unit of water. */
  waterRate: number
  /** Added to reminders, such as "Paybill 123456, account B4". */
  payTo: string
  language: Language
}

export const defaultSettings: Settings = { theme: 'system', dueDay: 5, waterRate: 0, payTo: '', language: 'en' }

export function cleanSettings(value: unknown): Settings {
  const saved = isRecord(value) ? value : {}
  const { theme, dueDay, waterRate, payTo, language } = saved
  return {
    theme: theme === 'light' || theme === 'dark' ? theme : 'system',
    dueDay: Number.isInteger(dueDay) && (dueDay as number) >= 1 && (dueDay as number) <= 28 ? (dueDay as number) : 5,
    waterRate: Number.isSafeInteger(waterRate) && (waterRate as number) > 0 ? (waterRate as number) : 0,
    payTo: typeof payTo === 'string' ? payTo.slice(0, 120) : '',
    language: language === 'sw' ? 'sw' : 'en',
  }
}

export const settingsStore = createStore('pangisha.settings', (raw) => cleanSettings(parseJson(raw)))
export const useSettings = settingsStore.use
export const changeSettings = (change: Partial<Settings>): boolean =>
  settingsStore.update((settings) => ({ ...settings, ...change }))
