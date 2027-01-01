import { settingsStore } from './settings'

/** index.html does the same before the first paint. Keep the two in step. */
export function applyTheme() {
  const { theme, look } = settingsStore.get()
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  const paper = look === 'blueprint' ? { light: '#0c3468', dark: '#081f40' } : { light: '#eef1f4', dark: '#121722' }
  document.documentElement.dataset.look = look
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', paper[dark ? 'dark' : 'light'])
}
