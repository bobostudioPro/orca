export type CnbGlobalSettings = {
  /** Trusted CNB API URL (https://api.cnb.cool or a private host) used when ORCA_CNB_API_BASE_URL is unset. */
  cnbApiBaseUrl?: string | null
  /** One-shot guard: existing profiles gain the CNB task source once. */
  visibleTaskProvidersCnbMigrationApplied?: boolean
}

export function normalizeCnbApiBaseUrlSetting(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }
  const trimmed = value.trim()
  if (!trimmed) {
    return null
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    if (parsed.username || parsed.href.includes('@')) {
      return null
    }
    return canonicalizeCnbApiBaseUrl(parsed)
  } catch {
    return null
  }
}

export function canonicalizeCnbApiBaseUrl(parsed: URL): string {
  const hostname = parsed.hostname.toLowerCase()
  if (hostname === 'cnb.cool' || hostname === 'www.cnb.cool' || hostname === 'api.cnb.cool') {
    return 'https://api.cnb.cool'
  }
  const pathname = parsed.pathname.replace(/\/+$/, '')
  return `${parsed.origin}${pathname}`
}
