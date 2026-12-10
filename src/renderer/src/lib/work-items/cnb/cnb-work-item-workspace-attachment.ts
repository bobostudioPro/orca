import type { CnbWorkItemType } from '../../../../../shared/cnb/cnb-types'
import { getWorkspaceAttachments } from '../../../../../shared/workspace-attachments/workspace-attachments'
import { parseWorkspaceReferenceUrl } from '../../../../../shared/workspace-attachments/workspace-reference-identity'
import type { Worktree } from '../../../../../shared/worktree/types'

function cnbReferenceKey(url: string | undefined): string | null {
  if (!url) {
    return null
  }
  try {
    const parsed = parseWorkspaceReferenceUrl(url, 'cnb')
    if (!parsed.url) {
      return null
    }
    const parsedUrl = new URL(parsed.url)
    return `${parsedUrl.host}${parsedUrl.pathname}`.toLowerCase()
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

export function findCnbWorkItemWorkspaceAttachment(
  worktrees: readonly Worktree[],
  repoId: string | null | undefined,
  type: CnbWorkItemType,
  number: number,
  sourceUrl?: string,
  headRef?: string
): Worktree | null {
  if (!repoId) {
    return null
  }

  const sourceKey = cnbReferenceKey(sourceUrl)
  const attached =
    worktrees.find((worktree) => {
      if (worktree.isArchived) {
        return false
      }
      return getWorkspaceAttachments(worktree).some((item) => {
        if (item.provider !== 'cnb' || item.type !== type || item.number !== number) {
          return false
        }
        const linkedKey = cnbReferenceKey(item.url)
        if (sourceKey && linkedKey) {
          return sourceKey === linkedKey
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
