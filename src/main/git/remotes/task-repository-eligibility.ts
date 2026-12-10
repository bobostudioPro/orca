import { parseGitRemoteVerboseOutput } from '../../../shared/git/remotes/git-remote-identity'
import { isUnresolvedSshHostAlias } from '../../../shared/git/remotes/git-remote-host-alias'
import { getPublicForgeProviderForHost } from '../../../shared/git/remotes/public-forge-host'
import { isDefaultGitHubHost } from '../../../shared/github/repositories/repository-identity-key'
import {
  hasPossibleGitHubEnterpriseHost,
  isGitHubHostAuthenticated
} from '../../github/repositories/github-enterprise-repository'
import {
  gitHubSshConfigHostAlias,
  parseGitHubRemoteIdentity
} from '../../github/repositories/github-remote-identity-parsing'
import { resolveSshConfigHostname } from '../../github/repositories/github-ssh-host-alias-resolution'
import {
  getGlabKnownHosts,
  getGlabPartialHosts
} from '../../gitlab/projects/gitlab-known-host-probe'
import { parseGitLabProjectRef } from '../../gitlab/projects/project-ref-parser'
import { getGiteaAuthConfig } from '../../gitea/auth-config'
import { readCachedRemoteVerbose } from './remote-verbose-cache'
import type { RemoteRefLocalGitOptions } from './remote-ref-probe-cache'

/** Undefined means SSH could not rule out a GitHub source. */
async function githubCandidateHost(
  repoPath: string,
  url: string,
  localGitOptions: RemoteRefLocalGitOptions
): Promise<string | null | undefined> {
  // The identity parser expects a user, but OpenSSH can supply it for an SCP-style remote.
  const userlessScp = /^([^@:/\\\s]+):(?!\/\/)(\S+)$/.exec(url)
  const transportUrl =
    userlessScp && !/^[a-z]:[/\\]/i.test(url)
      ? `git@${userlessScp[1]}:${userlessScp[2].replace(/^\/+/, '')}`
      : url
  const identity = parseGitHubRemoteIdentity(transportUrl)
  if (!identity) {
    return null
  }
  const alias = gitHubSshConfigHostAlias(transportUrl)
  if (!alias || getPublicForgeProviderForHost(identity.host) === 'github') {
    return identity.host
  }
  if (!/^[a-z0-9_][a-z0-9_.-]*$/i.test(alias)) {
    return undefined
  }
  const { hostname } = await resolveSshConfigHostname(alias, { repoPath, ...localGitOptions })
  return !hostname || isUnresolvedSshHostAlias(hostname) ? undefined : hostname
}

/** A remote on the configured Gitea / Forgejo server is not a possible GitHub Enterprise host. */
function isConfiguredGiteaHost(host: string): boolean {
  const { apiBaseUrl } = getGiteaAuthConfig()
  if (!apiBaseUrl) {
    return false
  }
  try {
    return new URL(apiBaseUrl).hostname.toLowerCase() === host.toLowerCase()
  } catch {
    return false
  }
}

function isGiteaRemoteUrl(url: string): boolean {
  const identity = parseGitHubRemoteIdentity(url)
  if (!identity) {
    return false
  }
  return (
    getPublicForgeProviderForHost(identity.host) === 'gitea' || isConfiguredGiteaHost(identity.host)
  )
}

/** Call only after the requested provider found no usable source; unknown is never exclusion evidence. */
export async function isTaskRepositoryIneligible(
  repoPath: string,
  provider: 'github' | 'gitlab' | 'gitea' | 'cnb',
  connectionId?: string | null,
  localGitOptions: RemoteRefLocalGitOptions = {}
): Promise<boolean> {
  // A Gitea remote is resolved per repo by the list service; an unknown host is never exclusion evidence.
  if (provider === 'gitea' || provider === 'cnb') {
    return false
  }
  if (connectionId) {
    return false
  }
  try {
    // Config-signed complete `remote -v` output covers upstream and extra remotes while avoiding repeated spawns.
    const stdout = await readCachedRemoteVerbose(repoPath, {
      ...(localGitOptions.wslDistro ? { wslDistro: localGitOptions.wslDistro } : {}),
      ...(localGitOptions.admissionTier ? { admissionTier: localGitOptions.admissionTier } : {})
    })
    const remotes = parseGitRemoteVerboseOutput(stdout)
    if (remotes.length === 0) {
      return false
    }
    // Why: a repo whose every remote is the configured Gitea / Forgejo server cannot be a GitHub source.
    if (provider === 'github' && remotes.every(({ url }) => isGiteaRemoteUrl(url))) {
      return true
    }
    if (provider === 'github') {
      // Partial glab auth still proves the hosts that did log in.
      const gitLabHosts = [
        ...(await getGlabKnownHosts(connectionId, localGitOptions)),
        ...getGlabPartialHosts(connectionId, localGitOptions)
      ]
      const otherRemotes = remotes.filter(({ url }) => !parseGitLabProjectRef(url, gitLabHosts))
      if (otherRemotes.length === remotes.length) {
        return false
      }
      const enterpriseCandidates = new Set<string>()
      for (const { url } of otherRemotes) {
        const host = await githubCandidateHost(repoPath, url, localGitOptions)
        if (host === undefined) {
          return false
        }
        if (!host) {
          continue
        }
        const owner = getPublicForgeProviderForHost(host)
        if (owner === 'github') {
          return false
        }
        // Why: a configured Gitea / Forgejo host cannot be GitHub Enterprise, so it is not unknown evidence.
        if (owner === 'gitea' || isConfiguredGiteaHost(host)) {
          continue
        }
        if (!owner) {
          enterpriseCandidates.add(host)
        }
      }
      return !(await hasPossibleGitHubEnterpriseHost(
        enterpriseCandidates,
        repoPath,
        localGitOptions
      ))
    }
    for (const { url } of remotes) {
      const identity = parseGitHubRemoteIdentity(url)
      if (
        !identity ||
        (!isDefaultGitHubHost(identity.host) &&
          !(await isGitHubHostAuthenticated(identity.host, repoPath, null, localGitOptions)))
      ) {
        return false
      }
    }
    return true
  } catch {
    return false
  }
}
