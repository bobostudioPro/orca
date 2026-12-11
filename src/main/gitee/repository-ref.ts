import { createRemoteRefProbeCache } from '../git/remotes/remote-ref-probe-cache'
import { isLocalFilesystemRemote } from '../../shared/git/remotes/git-remote-identity'
import { GITEE_API_BASE_URL, GITEE_HOST, GITEE_WEB_BASE_URL } from './auth-config'

export { encodedGiteeRepoPath, giteeWorkItemUrl } from './repo-path'

export type GiteeRepoRef = {
  host: typeof GITEE_HOST
  owner: string
  repo: string
  apiBaseUrl: typeof GITEE_API_BASE_URL
  webBaseUrl: typeof GITEE_WEB_BASE_URL
  // True when the remote URL itself fixed scheme and port (HTTP/S remote).
  explicitHttpRemote: boolean
}

type LocalGitExecOptions = {
  wslDistro?: string
}

const GITEE_WWW_HOST = 'www.gitee.com'
const GITEE_SSH_PORT = '22'

const repoRefProbeCache = createRemoteRefProbeCache(parseGiteeRepoRef)

/** @internal - exposed for tests only */
export function _resetGiteeRepoRefCache(): void {
  repoRefProbeCache.clear()
}

/** @internal - exposed for tests only */
export function _getGiteeRepoRefCacheSize(): number {
  return repoRefProbeCache.size()
}

function normalizeGiteeHostname(hostname: string): typeof GITEE_HOST | null {
  const normalized = hostname.toLowerCase().replace(/\.$/, '')
  return normalized === GITEE_HOST || normalized === GITEE_WWW_HOST ? GITEE_HOST : null
}

function decodeSegment(value: string): string | null {
  try {
    const decoded = decodeURIComponent(value)
    return decoded && !decoded.includes('/') && decoded !== '.' && decoded !== '..' ? decoded : null
  } catch {
    return null
  }
}

function parsePath(pathname: string): { owner: string; repo: string } | null {
  const withoutSuffix = pathname.replace(/\/+$/, '').replace(/\.git$/i, '')
  const parts = withoutSuffix
    .split('/')
    .filter((part) => part.length > 0)
    .map(decodeSegment)
  if (parts.length !== 2 || parts[0] === null || parts[1] === null) {
    return null
  }
  return { owner: parts[0], repo: parts[1] }
}

function makeRepoRef(path: string, explicitHttpRemote: boolean): GiteeRepoRef | null {
  const parsed = parsePath(path)
  return parsed
    ? {
        host: GITEE_HOST,
        owner: parsed.owner,
        repo: parsed.repo,
        apiBaseUrl: GITEE_API_BASE_URL,
        webBaseUrl: GITEE_WEB_BASE_URL,
        explicitHttpRemote
      }
    : null
}

export function parseGiteeRepoRef(remoteUrl: string): GiteeRepoRef | null {
  const trimmed = remoteUrl.trim()
  // Git reads `C:/...` as a local Windows path, never as scp-like `host:path`.
  if (isLocalFilesystemRemote(trimmed)) {
    return null
  }
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
    const scpLike = trimmed.match(/^(?:[^@/:]+@)?([^:\s/]+):([^\s]+?)(?:\.git)?$/)
    if (scpLike) {
      const host = normalizeGiteeHostname(scpLike[1] ?? '')
      return host ? makeRepoRef(scpLike[2] ?? '', false) : null
    }
  }

  try {
    const url = new URL(trimmed)
    const protocol = url.protocol.toLowerCase()
    if (!['http:', 'https:', 'ssh:', 'git+ssh:'].includes(protocol)) {
      return null
    }
    const isHttp = protocol === 'http:' || protocol === 'https:'
    // HTTP Basic credentials change the remote identity; SSH's `git@` user is expected.
    if (isHttp && /^[a-z][a-z0-9+.-]*:\/\/[^/]*@/i.test(trimmed)) {
      return null
    }
    const host = normalizeGiteeHostname(url.hostname)
    if (!host) {
      return null
    }
    if (isHttp ? url.port !== '' : url.port !== '' && url.port !== GITEE_SSH_PORT) {
      return null
    }
    return makeRepoRef(url.pathname, isHttp)
  } catch {
    return null
  }
}

export async function getGiteeRepoRefForRemote(
  repoPath: string,
  remoteName: string,
  connectionId?: string | null,
  localGitOptions: LocalGitExecOptions = {}
): Promise<GiteeRepoRef | null> {
  return repoRefProbeCache.get(repoPath, remoteName, connectionId, localGitOptions)
}

export async function getGiteeRepoRef(
  repoPath: string,
  connectionId?: string | null,
  localGitOptions: LocalGitExecOptions = {}
): Promise<GiteeRepoRef | null> {
  return getGiteeRepoRefForRemote(repoPath, 'origin', connectionId, localGitOptions)
}
