export function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

export function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

export function asTrimmedString(value: unknown): string | null {
  const text = asString(value)?.trim() ?? ''
  return text.length > 0 ? text : null
}

/** Gitee returns numeric file counters as strings as well as numbers. */
export function asNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

export function asInteger(value: unknown): number | null {
  const parsed = asNumber(value)
  return parsed !== null && Number.isSafeInteger(parsed) ? parsed : null
}

export function asBoolean(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null
}

export function asPullRequestNumber(value: unknown): number | null {
  const number = asInteger(value)
  return number !== null && number > 0 ? number : null
}

export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}
