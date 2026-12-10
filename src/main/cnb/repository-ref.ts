import { createRemoteRefProbeCache } from '../git/remotes/remote-ref-probe-cache'
import { isLocalFilesystemRemote } from '../../shared/git/remotes/git-remote-identity'
import { getPublicForgeProviderForHost } from '../../shared/git/remotes/public-forge-host'
import { getCnbAuthConfig } from './auth-config'

export type CnbRepoRef = {
  host: string
  owner: string
  repo: string
  apiBaseUrl: string
  webBaseUrl: string
  explicitHttpRemote: boolean
}

type LocalGitExecOptions = {
  wslDistro?: string
}

const repoRefProbeCache = createRemoteRefProbeCache(parseCnbRepoRef)

export function _resetCnbRepoRefCache(): void {
  repoRefProbeCache.clear()
}

function decodeSegment(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function parsePath(pathname: string): { owner: string; repo: string } | null {
  const withoutSuffix = pathname.replace(/\/+$/, '').replace(/\.git$/i, '')
  const parts = withoutSuffix
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length < 2) {
    return null
  }
  const owner = decodeSegment(parts[0] ?? '')
  const repo = decodeSegment(parts.slice(1).join('/'))
  if (!owner || !repo) {
    return null
  }
  return { owner, repo }
}

function apiBaseUrlForHost(host: string, webOrigin: string): string {
  const hostname = host.toLowerCase().replace(/:\d+$/, '')
  if (hostname === 'cnb.cool' || hostname === 'www.cnb.cool' || hostname === 'api.cnb.cool') {
    return 'https://api.cnb.cool'
  }
  return webOrigin.replace(/\/+$/, '')
}

/** CNB is one service or an explicitly configured host; unknown hosts may be self-hosted Gitea. */
function isConfiguredCnbHost(hostname: string): boolean {
  const { apiBaseUrl } = getCnbAuthConfig()
  if (!apiBaseUrl) {
    return false
  }
  try {
    return new URL(apiBaseUrl).hostname.toLowerCase() === hostname
  } catch {
    return false
  }
}

function makeRepoRef(
  host: string,
  path: string,
  webOrigin: string,
  explicitHttpRemote: boolean
): CnbRepoRef | null {
  const normalizedHost = host.toLowerCase()
  const publicProvider = getPublicForgeProviderForHost(normalizedHost)
  if (!normalizedHost || (publicProvider && publicProvider !== 'cnb')) {
    return null
  }
  if (!publicProvider && !isConfiguredCnbHost(normalizedHost)) {
    return null
  }
  const parsed = parsePath(path)
  if (!parsed) {
    return null
  }
  const webBaseUrl =
    normalizedHost === 'api.cnb.cool' ? 'https://cnb.cool' : webOrigin.replace(/\/+$/, '')
  return {
    host: normalizedHost,
    owner: parsed.owner,
    repo: parsed.repo,
    apiBaseUrl: apiBaseUrlForHost(normalizedHost, webBaseUrl),
    webBaseUrl,
    explicitHttpRemote
  }
}

export function parseCnbRepoRef(remoteUrl: string): CnbRepoRef | null {
  const trimmed = remoteUrl.trim()
  if (isLocalFilesystemRemote(trimmed)) {
    return null
  }
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
    const scpLike = trimmed.match(/^(?:[^@/:]+@)?([^:\s/]+):([^\s]+?)(?:\.git)?$/)
    if (scpLike) {
      return makeRepoRef(scpLike[1], scpLike[2], `https://${scpLike[1].toLowerCase()}`, false)
    }
  }
  try {
    const url = new URL(trimmed)
    const protocol = url.protocol.toLowerCase()
    if (!['http:', 'https:', 'ssh:', 'git+ssh:'].includes(protocol)) {
      return null
    }
    const isHttp = protocol === 'http:' || protocol === 'https:'
    const webOrigin = isHttp ? `${protocol}//${url.host}` : `https://${url.hostname.toLowerCase()}`
    return makeRepoRef(url.hostname, url.pathname, webOrigin, isHttp)
  } catch {
    return null
  }
}

export async function getCnbRepoRefForRemote(
  repoPath: string,
  remoteName: string,
  connectionId?: string | null,
  localGitOptions: LocalGitExecOptions = {}
): Promise<CnbRepoRef | null> {
  return repoRefProbeCache.get(repoPath, remoteName, connectionId, localGitOptions)
}

export async function getCnbRepoRef(
  repoPath: string,
  connectionId?: string | null,
  localGitOptions: LocalGitExecOptions = {}
): Promise<CnbRepoRef | null> {
  return getCnbRepoRefForRemote(repoPath, 'origin', connectionId, localGitOptions)
}

export function encodedCnbRepoPath(repo: CnbRepoRef): string {
  return `${repo.owner}/${repo.repo}`
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/')
}

export function cnbWorkItemUrl(repo: CnbRepoRef, type: 'pr' | 'issue', number: number): string {
  const kind = type === 'pr' ? 'pulls' : 'issues'
  return `${repo.webBaseUrl.replace(/\/+$/, '')}/${encodedCnbRepoPath(repo)}/-/${kind}/${number}`
}
