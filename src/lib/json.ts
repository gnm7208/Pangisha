export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function parseJson(raw: string | null): unknown {
  try {
    return raw ? JSON.parse(raw) : undefined
  } catch {
    return undefined
  }
}

/** Keep the parts of a saved record that still make sense, and drop the rest. */
export const pick = <T>(value: unknown, valid: (item: unknown, key: string) => boolean): Record<string, T> =>
  Object.fromEntries(
    Object.entries(isRecord(value) ? value : {}).filter(([key, item]) => valid(item, key)),
  ) as Record<string, T>

export const omit = <T>(record: Record<string, T>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([other]) => other !== key))
