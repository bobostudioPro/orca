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
export type GiteaStoredMetadata = {
  version: 1
  baseUrl: string
  account: string | null
  updatedAt: string
}

export type GiteaStoredSecret = {
  token: string
  baseUrl?: string | null
}

export type GiteaCredentialSaveInput = {
  baseUrl: string
  account: string | null
  token: string
}

let cachedMetadata: GiteaStoredMetadata | null = null
let metadataLoadedFromDisk = false
let cachedSecret: GiteaStoredSecret | null = null
let credentialError: string | null = null

function getOrcaDir(): string {
  return join(homedir(), '.orca')
}

function getMetadataPath(): string {
  return join(getOrcaDir(), 'gitea-credential.json')
}

export function getGiteaSecretPath(): string {
  return join(getOrcaDir(), 'gitea-credential.enc')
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

async function readMetadataFromDisk(): Promise<GiteaStoredMetadata | null> {
  const path = getMetadataPath()
  if (!(await credentialFileExists(path))) {
    return null
  }
  try {
    const parsed: Partial<GiteaStoredMetadata> = JSON.parse(await readFile(path, 'utf-8'))
    const baseUrl = asOptionalString(parsed.baseUrl)
    if (!baseUrl) {
      return null
    }
    return {
      version: 1,
      baseUrl,
      account: asOptionalString(parsed.account),
      updatedAt: asOptionalString(parsed.updatedAt) ?? ''
    }
  } catch {
    return null
  }
}

async function loadMetadata(): Promise<GiteaStoredMetadata | null> {
  if (!metadataLoadedFromDisk) {
    cachedMetadata = await readMetadataFromDisk()
    metadataLoadedFromDisk = true
  }
  return cachedMetadata
}

export async function getStoredGiteaMetadata(): Promise<GiteaStoredMetadata | null> {
  return inCredentialFileOrder(`${getGiteaSecretPath()}.mutation`, loadMetadata)
}

/** Presence checks must avoid keychain prompts. */
export async function hasStoredGiteaCredential(): Promise<boolean> {
  return (
    (await getStoredGiteaMetadata()) !== null &&
    (await credentialFileHasContent(getGiteaSecretPath()))
  )
}

export function getStoredGiteaCredentialError(): string | null {
  return credentialError
}

// Without force, read memory only; forced decryption can throw CredentialDecryptionError.
export async function loadStoredGiteaSecret(
  options: { force?: boolean } = {}
): Promise<GiteaStoredSecret | null> {
  return inCredentialFileOrder(`${getGiteaSecretPath()}.mutation`, () => loadSecret(options))
}

export async function loadStoredGiteaCredential(options: { force?: boolean } = {}): Promise<{
  secret: GiteaStoredSecret | null
  metadata: GiteaStoredMetadata | null
}> {
  return inCredentialFileOrder(`${getGiteaSecretPath()}.mutation`, async () => ({
    secret: await loadSecret(options),
    metadata: await loadMetadata()
  }))
}

async function loadSecret(options: { force?: boolean }): Promise<GiteaStoredSecret | null> {
  if (cachedSecret !== null) {
    return cachedSecret
  }
  if (!options.force) {
    return null
  }
  const path = getGiteaSecretPath()
  if (!(await credentialFileExists(path))) {
    return null
  }
  try {
    const token = await readStoredCredentialToken('Gitea', await readFile(path))
    if (!token) {
      return null
    }
    const parsed: Partial<GiteaStoredSecret> = JSON.parse(token)
    const storedToken = asOptionalString(parsed.token)?.trim()
    if (!storedToken) {
      return null
    }
    cachedSecret = {
      token: storedToken,
      baseUrl: asOptionalString(parsed.baseUrl)
    }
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

export async function getGiteaCredentialProtection(): Promise<SecretAtRestProtection | null> {
  return readCredentialFileProtection(getGiteaSecretPath())
}

export async function saveGiteaCredential(input: GiteaCredentialSaveInput): Promise<void> {
  return inCredentialFileOrder(`${getGiteaSecretPath()}.mutation`, async () => {
    await ensureOrcaDir()
    const secret: GiteaStoredSecret = { token: input.token, baseUrl: input.baseUrl }
    await writeEncryptedCredential('Gitea', getGiteaSecretPath(), JSON.stringify(secret))
    const metadata: GiteaStoredMetadata = {
      version: 1,
      baseUrl: input.baseUrl,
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
export async function clearStoredGiteaCredential(): Promise<void> {
  return inCredentialFileOrder(`${getGiteaSecretPath()}.mutation`, async () => {
    try {
      for (const path of [getGiteaSecretPath(), getMetadataPath()]) {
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
export function _resetGiteaCredentialCache(): void {
  cachedMetadata = null
  metadataLoadedFromDisk = false
  cachedSecret = null
  credentialError = null
}
