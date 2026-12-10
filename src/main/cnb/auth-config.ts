import { canonicalizeCnbApiBaseUrl } from '../../shared/source-control/cnb-settings'

export type CnbAuthConfig = {
  apiBaseUrl: string | null
  apiBaseUrlFromEnv?: boolean
  token: string | null
}

let cnbApiBaseUrlResolver: (() => unknown) | null = null

export function setCnbApiBaseUrlResolver(resolver: (() => unknown) | null): void {
  cnbApiBaseUrlResolver = resolver
}

export function cnbEnvValue(name: string): string | null {
  const value = process.env[name]?.trim() ?? ''
  return value.length > 0 ? value : null
}

export function normalizeCnbApiBaseUrl(value: string): string {
  try {
    return canonicalizeCnbApiBaseUrl(new URL(value.trim()))
  } catch {
    return value.trim().replace(/\/+$/, '')
  }
}

function isHttpOrHttpsUrl(rawUrl: string): boolean {
  try {
    const { protocol } = new URL(rawUrl)
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

function readResolvedCnbApiBaseUrl(): string | null {
  const raw = cnbApiBaseUrlResolver?.()
  if (typeof raw !== 'string') {
    return null
  }
  const trimmed = raw.trim()
  return trimmed.length > 0 ? trimmed : null
}

export function getCnbAuthConfig(): CnbAuthConfig {
  const envUrl = cnbEnvValue('ORCA_CNB_API_BASE_URL') ?? cnbEnvValue('CNB_API_ENDPOINT')
  const configured = envUrl ?? readResolvedCnbApiBaseUrl()
  const apiBaseUrl =
    configured && isHttpOrHttpsUrl(configured) ? normalizeCnbApiBaseUrl(configured) : null
  return {
    apiBaseUrl,
    apiBaseUrlFromEnv: envUrl !== null,
    token: cnbEnvValue('ORCA_CNB_TOKEN') ?? cnbEnvValue('CNB_TOKEN')
  }
}

function sameHostname(configuredUrl: string, repoApiBaseUrl: string): boolean {
  try {
    return new URL(configuredUrl).hostname === new URL(repoApiBaseUrl).hostname
  } catch {
    return false
  }
}

export function cnbApiBaseUrlForRepo(repo: {
  apiBaseUrl: string
  explicitHttpRemote?: boolean
}): string {
  const env = cnbEnvValue('ORCA_CNB_API_BASE_URL') ?? cnbEnvValue('CNB_API_ENDPOINT')
  if (env) {
    return isHttpOrHttpsUrl(env) ? normalizeCnbApiBaseUrl(env) : repo.apiBaseUrl
  }
  if (repo.explicitHttpRemote) {
    return repo.apiBaseUrl
  }
  const settings = readResolvedCnbApiBaseUrl()
  return settings && isHttpOrHttpsUrl(settings) && sameHostname(settings, repo.apiBaseUrl)
    ? normalizeCnbApiBaseUrl(settings)
    : repo.apiBaseUrl
}

export function cnbAuthHeadersForBaseUrl(
  baseUrl: string,
  config: CnbAuthConfig = getCnbAuthConfig()
): Record<string, string> {
  if (!config.token || !config.apiBaseUrl) {
    return {}
  }
  try {
    const target = new URL(baseUrl)
    const configured = new URL(config.apiBaseUrl)
    return (target.protocol === 'http:' || target.protocol === 'https:') &&
      target.origin === configured.origin
      ? { Authorization: `Bearer ${config.token}` }
      : {}
  } catch {
    return {}
  }
}

export const CNB_API_ACCEPT = 'application/vnd.cnb.api+json'
