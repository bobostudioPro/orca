/** Preflight shape for token-backed integrations reported on the client. */
export type IntegrationAccountStatus = {
  configured: boolean
  authenticated: boolean
  account: string | null
}

export type TokenProviderPreflightStatus = IntegrationAccountStatus & {
  baseUrl: string | null
  tokenConfigured: boolean
  baseUrlFromEnv?: boolean
}
