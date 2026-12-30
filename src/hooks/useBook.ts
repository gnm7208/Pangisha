import { useSyncExternalStore } from 'react'
import { parseBook, type Book } from '../lib/book'
import { createStore } from '../lib/store'

export const bookStore = createStore('pangisha.book', parseBook)
export const useBook = bookStore.use

let failed = false
const listeners = new Set<() => void>()

/** Change the rent book. If the browser refuses to store it, a warning stays on screen until a save works. */
export function changeBook(change: (book: Book) => Book) {
  // Ask the browser not to clear this app's data when the phone runs low on space.
  void navigator.storage?.persist?.().catch(() => undefined)
  failed = !bookStore.update(change)
  listeners.forEach((listener) => listener())
}

export const useSaveFailed = (): boolean =>
  useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, () => failed)
