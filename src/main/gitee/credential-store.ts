import { mkdir, readFile, unlink } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { credentialFileExists, inCredentialFileOrder } from '../credentials/credential-file-io'
import {
  CredentialDecryptionError,
  credentialFileHasContent,
  readStoredCredentialToken,
  writeCredentialFileAtomic,
  writeEncryptedCredential
} from '../credentials/integration-credential-file'
import { readCredentialFileProtection } from '../credentials/credential-file-protection'
import type { SecretAtRestProtection } from '../../shared/secure-storage/secret-at-rest-protection'

// Plaintext display metadata lets status reads avoid keychain prompts.
export type GiteeStoredMetadata = {
  version: 1
  account: string | null
  updatedAt: string
}

export type GiteeStoredSecret = {
  token: string
}

export type GiteeCredentialSaveInput = {
  account: string | null
  token: string
}

let cachedMetadata: GiteeStoredMetadata | null = null
let metadataLoadedFromDisk = false
let cachedSecret: GiteeStoredSecret | null = null
let credentialError: string | null = null

function getOrcaDir(): string {
  return join(homedir(), '.orca')
}

function getMetadataPath(): string {
  return join(getOrcaDir(), 'gitee-credential.json')
}

export function getGiteeSecretPath(): string {
  return join(getOrcaDir(), 'gitee-credential.enc')
}

async function ensureOrcaDir(): Promise<void> {
  const dir = getOrcaDir()
  if (!(await credentialFileExists(dir))) {
    await mkdir(dir, { recursive: true })
  }
}

function asOptionalString(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function isErrnoException(error: unknown): error is NodeJS.ErrnoException {
  return typeof error === 'object' && error !== null && 'code' in error
}

async function readMetadataFromDisk(): Promise<GiteeStoredMetadata | null> {
  const path = getMetadataPath()
  if (!(await credentialFileExists(path))) {
    return null
  }
  try {
    const parsed: unknown = JSON.parse(await readFile(path, 'utf-8'))
    if (typeof parsed !== 'object' || parsed === null) {
      return null
    }
    const record = parsed as Partial<GiteeStoredMetadata>
    return {
      version: 1,
      account: asOptionalString(record.account),
      updatedAt: asOptionalString(record.updatedAt) ?? ''
    }
  } catch {
    return null
  }
}

async function loadMetadata(): Promise<GiteeStoredMetadata | null> {
  if (!metadataLoadedFromDisk) {
    cachedMetadata = await readMetadataFromDisk()
    metadataLoadedFromDisk = true
  }
  return cachedMetadata
}

export async function getStoredGiteeMetadata(): Promise<GiteeStoredMetadata | null> {
  return inCredentialFileOrder(`${getGiteeSecretPath()}.mutation`, loadMetadata)
}

/** Presence checks must avoid keychain prompts. */
export async function hasStoredGiteeCredential(): Promise<boolean> {
  return (
    (await getStoredGiteeMetadata()) !== null &&
    (await credentialFileHasContent(getGiteeSecretPath()))
  )
}

export function getStoredGiteeCredentialError(): string | null {
  return credentialError
}

// Without force, read memory only; forced decryption can throw CredentialDecryptionError.
export async function loadStoredGiteeSecret(
  options: { force?: boolean } = {}
): Promise<GiteeStoredSecret | null> {
  return inCredentialFileOrder(`${getGiteeSecretPath()}.mutation`, () => loadSecret(options))
}

export async function loadStoredGiteeCredential(options: { force?: boolean } = {}): Promise<{
  secret: GiteeStoredSecret | null
  metadata: GiteeStoredMetadata | null
}> {
  return inCredentialFileOrder(`${getGiteeSecretPath()}.mutation`, async () => ({
    secret: await loadSecret(options),
    metadata: await loadMetadata()
  }))
}

async function loadSecret(options: { force?: boolean }): Promise<GiteeStoredSecret | null> {
  if (cachedSecret !== null) {
    return cachedSecret
  }
  if (!options.force) {
    return null
  }
  const path = getGiteeSecretPath()
  if (!(await credentialFileExists(path))) {
    return null
  }
  try {
    const token = await readStoredCredentialToken('Gitee', await readFile(path))
    if (!token) {
      return null
    }
    const parsed: unknown = JSON.parse(token)
    if (typeof parsed !== 'object' || parsed === null) {
      return null
    }
    const storedToken = asOptionalString((parsed as Partial<GiteeStoredSecret>).token)?.trim()
    if (!storedToken) {
      return null
    }
    cachedSecret = { token: storedToken }
    credentialError = null
    return cachedSecret
  } catch (error) {
    if (error instanceof CredentialDecryptionError) {
      credentialError = error.message
      throw error
    }
    return null
  }
}

export async function getGiteeCredentialProtection(): Promise<SecretAtRestProtection | null> {
  return readCredentialFileProtection(getGiteeSecretPath())
}

export async function saveGiteeCredential(input: GiteeCredentialSaveInput): Promise<void> {
  return inCredentialFileOrder(`${getGiteeSecretPath()}.mutation`, async () => {
    await ensureOrcaDir()
    const secret: GiteeStoredSecret = { token: input.token }
    await writeEncryptedCredential('Gitee', getGiteeSecretPath(), JSON.stringify(secret))
    const metadata: GiteeStoredMetadata = {
      version: 1,
      account: input.account,
      updatedAt: new Date().toISOString()
    }
    await writeCredentialFileAtomic(
      getMetadataPath(),
      Buffer.from(JSON.stringify(metadata, null, 2), 'utf-8')
    )
    cachedMetadata = metadata
    metadataLoadedFromDisk = true
    cachedSecret = secret
    credentialError = null
  })
}

// Surface failed deletes so credentials cannot silently reappear on relaunch.
export async function clearStoredGiteeCredential(): Promise<void> {
  return inCredentialFileOrder(`${getGiteeSecretPath()}.mutation`, async () => {
    try {
      for (const path of [getGiteeSecretPath(), getMetadataPath()]) {
        try {
          await unlink(path)
        } catch (error) {
          if (!isErrnoException(error) || error.code !== 'ENOENT') {
            throw error
          }
        }
      }
    } finally {
      // Clear cached credentials even when deletion only partly succeeds.
      cachedMetadata = null
      metadataLoadedFromDisk = true
      cachedSecret = null
      credentialError = null
    }
  })
}

/** @internal - tests need a clean in-memory cache between cases. */
export function _resetGiteeCredentialCache(): void {
  cachedMetadata = null
  metadataLoadedFromDisk = false
  cachedSecret = null
  credentialError = null
}
