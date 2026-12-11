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

export type CnbStoredMetadata = {
  version: 1
  baseUrl: string
  account: string | null
  updatedAt: string
}

export type CnbStoredSecret = {
  token: string
  baseUrl?: string | null
}

export type CnbCredentialSaveInput = {
  baseUrl: string
  account: string | null
  token: string
}

let cachedMetadata: CnbStoredMetadata | null = null
let metadataLoadedFromDisk = false
let cachedSecret: CnbStoredSecret | null = null
let credentialError: string | null = null
void credentialError

function getOrcaDir(): string {
  return join(homedir(), '.orca')
}

function getMetadataPath(): string {
  return join(getOrcaDir(), 'cnb-credential.json')
}

export function getCnbSecretPath(): string {
  return join(getOrcaDir(), 'cnb-credential.enc')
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

async function readMetadataFromDisk(): Promise<CnbStoredMetadata | null> {
  const path = getMetadataPath()
  if (!(await credentialFileExists(path))) {
    return null
  }
  try {
    const parsed: Partial<CnbStoredMetadata> = JSON.parse(await readFile(path, 'utf-8'))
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

async function loadMetadata(): Promise<CnbStoredMetadata | null> {
  if (!metadataLoadedFromDisk) {
    cachedMetadata = await readMetadataFromDisk()
    metadataLoadedFromDisk = true
  }
  return cachedMetadata
}

export async function getStoredCnbMetadata(): Promise<CnbStoredMetadata | null> {
  return inCredentialFileOrder(`${getCnbSecretPath()}.mutation`, loadMetadata)
}

export async function hasStoredCnbCredential(): Promise<boolean> {
  return (
    (await getStoredCnbMetadata()) !== null && (await credentialFileHasContent(getCnbSecretPath()))
  )
}

export async function loadStoredCnbSecret(
  options: { force?: boolean } = {}
): Promise<CnbStoredSecret | null> {
  return inCredentialFileOrder(`${getCnbSecretPath()}.mutation`, () => loadSecret(options))
}

export async function loadStoredCnbCredential(options: { force?: boolean } = {}): Promise<{
  secret: CnbStoredSecret | null
  metadata: CnbStoredMetadata | null
}> {
  return inCredentialFileOrder(`${getCnbSecretPath()}.mutation`, async () => ({
    secret: await loadSecret(options),
    metadata: await loadMetadata()
  }))
}

async function loadSecret(options: { force?: boolean }): Promise<CnbStoredSecret | null> {
  if (cachedSecret !== null) {
    return cachedSecret
  }
  if (!options.force) {
    return null
  }
  const path = getCnbSecretPath()
  if (!(await credentialFileExists(path))) {
    return null
  }
  try {
    const token = await readStoredCredentialToken('CNB', await readFile(path))
    if (!token) {
      return null
    }
    const parsed: Partial<CnbStoredSecret> = JSON.parse(token)
    const storedToken = asOptionalString(parsed.token)?.trim()
    if (!storedToken) {
      return null
    }
    cachedSecret = { token: storedToken, baseUrl: asOptionalString(parsed.baseUrl) }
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

export async function getCnbCredentialProtection(): Promise<SecretAtRestProtection | null> {
  return readCredentialFileProtection(getCnbSecretPath())
}

export async function saveCnbCredential(input: CnbCredentialSaveInput): Promise<void> {
  return inCredentialFileOrder(`${getCnbSecretPath()}.mutation`, async () => {
    await ensureOrcaDir()
    const secret: CnbStoredSecret = { token: input.token, baseUrl: input.baseUrl }
    await writeEncryptedCredential('CNB', getCnbSecretPath(), JSON.stringify(secret))
    const metadata: CnbStoredMetadata = {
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

export async function clearStoredCnbCredential(): Promise<void> {
  return inCredentialFileOrder(`${getCnbSecretPath()}.mutation`, async () => {
    try {
      for (const path of [getCnbSecretPath(), getMetadataPath()]) {
        try {
          await unlink(path)
        } catch (error) {
          if (!isErrnoException(error) || error.code !== 'ENOENT') {
            throw error
          }
        }
      }
    } finally {
      cachedMetadata = null
      metadataLoadedFromDisk = true
      cachedSecret = null
      credentialError = null
    }
  })
}
