import type {
  GiteeWorkItemType,
  GiteeWorkItemNumber
} from '../../../../../shared/gitee/gitee-types'
import { getWorkspaceAttachments } from '../../../../../shared/workspace-attachments/workspace-attachments'
import type { Worktree } from '../../../../../shared/worktree/types'

function giteeReferenceKey(url: string | undefined): string | null {
  if (!url) {
    return null
  }
  try {
    const parsed = new URL(url)
    if (parsed.hostname !== 'gitee.com' && parsed.hostname !== 'www.gitee.com') {
      return null
    }
    return `${parsed.hostname.replace(/^www\./, '')}${parsed.pathname.replace(/\/+$/, '')}`.toLowerCase()
  } catch {
    return null
  }
}

function worktreeBranchName(worktree: Worktree): string {
  return worktree.branch.replace(/^refs\/heads\//, '').trim()
}

function headBranchName(headRef: string | undefined): string {
  return headRef?.replace(/^refs\/heads\//, '').trim() ?? ''
}

function sameWorkItemNumber(left: unknown, right: GiteeWorkItemNumber): boolean {
  return String(left) === String(right)
}

export function findGiteeWorkItemWorkspaceAttachment(
  worktrees: readonly Worktree[],
  repoId: string | null | undefined,
  type: GiteeWorkItemType,
  number: GiteeWorkItemNumber,
  sourceUrl?: string,
  headRef?: string
): Worktree | null {
  if (!repoId) {
    return null
  }

  const sourceKey = giteeReferenceKey(sourceUrl)
  const attached =
    worktrees.find((worktree) => {
      if (worktree.isArchived) {
        return false
      }
      return getWorkspaceAttachments(worktree).some((item) => {
        if (item.provider !== 'gitee' || item.type !== type) {
          return false
        }
        const linkedKey = giteeReferenceKey(item.url)
        // Gitee issues use alphanumeric codes, so the source URL is the strongest identity.
        if (sourceKey && linkedKey) {
          return sourceKey === linkedKey
        }
        if (!sameWorkItemNumber(item.number, number)) {
          return false
        }
        return worktree.repoId === repoId && (!item.repoId || item.repoId === repoId)
      })
    }) ?? null
  if (attached) {
    return attached
  }

  const branch = headBranchName(headRef)
  if (type !== 'pr' || !branch) {
    return null
  }
  return (
    worktrees.find((worktree) => {
      if (worktree.isArchived || worktree.repoId !== repoId) {
        return false
      }
      return worktreeBranchName(worktree) === branch
    }) ?? null
  )
}
