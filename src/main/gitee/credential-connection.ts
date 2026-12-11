import {
  clearStoredGiteeCredential,
  getGiteeCredentialProtection,
  getStoredGiteeMetadata,
  hasStoredGiteeCredential,
  saveGiteeCredential
} from './credential-store'
import { getGiteeAuthConfig } from './auth-config'
import { fetchGiteeUserResult, giteeAccountNameFromUser } from './user-request'
import {
  giteeConnectFailure,
  type GiteeConnectArgs,
  type GiteeConnectResult,
  type GiteeConnectionStatus
} from '../../shared/gitee/gitee-credentials'

export type { GiteeConnectArgs, GiteeConnectResult, GiteeConnectionStatus }

export async function connectGitee(input: GiteeConnectArgs): Promise<GiteeConnectResult> {
  const token = input.token.trim()
  if (!token) {
    return giteeConnectFailure('invalidInput')
  }
  // Verify the candidate token before it replaces a working credential.
  const result = await fetchGiteeUserResult({ token })
  if (!result.ok) {
    return giteeConnectFailure(result.reason)
  }
  const account = giteeAccountNameFromUser(result.user)
  await saveGiteeCredential({ token, account })
  return { ok: true, account }
}

export async function disconnectGitee(): Promise<void> {
  await clearStoredGiteeCredential()
}

// Status reads must avoid keychain prompts.
export async function getGiteeConnectionStatus(): Promise<GiteeConnectionStatus> {
  const env = getGiteeAuthConfig()
  if (env.token) {
    return {
      configured: true,
      source: 'environment',
      account: null,
      credentialProtection: null,
      tokenConfigured: true
    }
  }
  if (await hasStoredGiteeCredential()) {
    const metadata = await getStoredGiteeMetadata()
    return {
      configured: true,
      source: 'stored',
      account: metadata?.account ?? null,
      credentialProtection: await getGiteeCredentialProtection(),
      tokenConfigured: true
    }
  }
  return {
    configured: false,
    source: 'none',
    account: null,
    credentialProtection: null,
    tokenConfigured: false
  }
}
