import type { WorkspaceAttachment } from '../worktree/types'

/** Provider-proven hosted URL; `identifier` disambiguates Jira keys from issue numbers. */
export function resolveExternalReferenceUrl(
  item: WorkspaceAttachment,
  identifier: string | undefined
): string | undefined {
  const identity = item.taskSourceContext?.providerIdentity
  if (!identity || identity.provider !== item.provider) {
    return undefined
  }
  switch (identity.provider) {
    case 'github':
      return `https://${identity.host ?? 'github.com'}/${identity.owner}/${identity.repo}/${item.type === 'pr' ? 'pull' : 'issues'}/${item.number}`
    case 'gitlab':
      return identity.webUrl
        ? `${identity.webUrl.replace(/\/+$/, '')}/-/${item.type === 'mr' ? 'merge_requests' : 'issues'}/${item.number}`
        : undefined
    case 'gitea':
    case 'cnb':
      return identity.host && identity.owner && identity.repo
        ? `https://${identity.host}/${identity.owner}/${identity.repo}${identity.provider === 'cnb' ? '/-' : ''}/${item.type === 'pr' ? 'pulls' : 'issues'}/${item.number}`
        : undefined
    case 'gitee':
      return identity.owner && identity.repo
        ? `https://gitee.com/${identity.owner}/${identity.repo}/${item.type === 'pr' ? 'pulls' : 'issues'}/${item.number}`
        : undefined
    case 'jira':
      return identity.siteUrl && identifier
        ? `${identity.siteUrl.replace(/\/+$/, '')}/browse/${identifier}`
        : undefined
    case 'linear':
      return undefined
  }
}
