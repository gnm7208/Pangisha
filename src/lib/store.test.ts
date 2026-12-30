import { afterEach, expect, it, vi } from 'vitest'
import { createStore } from './store'

afterEach(() => vi.restoreAllMocks())

it('builds on what another tab saved, and on its own changes when saving fails', () => {
  const store = createStore('test', (raw) => (raw ? (JSON.parse(raw) as string[]) : []))
  expect(store.update((all) => [...all, 'a'])).toBe(true)
  localStorage.setItem('test', '["a","other tab"]')
  store.update((all) => [...all, 'b'])
  expect(store.get()).toEqual(['a', 'other tab', 'b'])

  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('full')
  })
  expect(store.update((all) => [...all, 'c'])).toBe(false)
  store.update((all) => [...all, 'd'])
  expect(store.get()).toEqual(['a', 'other tab', 'b', 'c', 'd'])
})
