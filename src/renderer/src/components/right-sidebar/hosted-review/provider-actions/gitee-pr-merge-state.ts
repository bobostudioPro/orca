import type { HostedReviewInfo } from '../../../../../../shared/source-control/hosted-review/hosted-review-contracts'
import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'

type GiteePRMergeStateReview = Pick<HostedReviewInfo, 'state' | 'mergeable'>

type MergePresentation = {
  label: string
  tooltip: string
  directMergeAvailable: boolean
}

/** Gitee reports mergeability as a boolean; the server rejects a blocked merge with 405/409. */
export function presentGiteePRMergeState(
  review: GiteePRMergeStateReview,
  t: Translate = translate
): MergePresentation {
  if (review.state === 'merged') {
    return {
      label: t('auto.components.right.sidebar.gitee.merge.state.merged', 'Merged'),
      tooltip: t(
        'auto.components.right.sidebar.gitee.merge.state.mergedTooltip',
        'This pull request is already merged'
      ),
      directMergeAvailable: false
    }
  }
  if (review.state === 'closed') {
    return {
      label: t('auto.components.right.sidebar.gitee.merge.state.closed', 'Closed'),
      tooltip: t(
        'auto.components.right.sidebar.gitee.merge.state.closedTooltip',
        'This pull request is closed'
      ),
      directMergeAvailable: false
    }
  }
  if (review.state === 'draft') {
    return {
      label: t('auto.components.right.sidebar.gitee.merge.state.draft', 'Draft'),
      tooltip: t(
        'auto.components.right.sidebar.gitee.merge.state.draftTooltip',
        'Mark this pull request ready for review before merging'
      ),
      directMergeAvailable: false
    }
  }
  if (review.mergeable === 'CONFLICTING') {
    return {
      label: t('auto.components.right.sidebar.gitee.merge.state.conflicts', 'Conflicts'),
      tooltip: t(
        'auto.components.right.sidebar.gitee.merge.state.conflictsTooltip',
        'Gitee reports merge conflicts'
      ),
      directMergeAvailable: false
    }
  }
  if (review.mergeable === 'UNKNOWN') {
    return {
      label: t('auto.components.right.sidebar.gitee.merge.state.checking', 'Checking'),
      tooltip: t(
        'auto.components.right.sidebar.gitee.merge.state.checkingTooltip',
        'Gitee is still computing mergeability'
      ),
      directMergeAvailable: false
    }
  }
  return {
    label: t('auto.components.right.sidebar.gitee.merge.state.mergeable', 'Able to merge'),
    tooltip: t(
      'auto.components.right.sidebar.gitee.merge.state.mergeableTooltip',
      'Gitee says this pull request can merge'
    ),
    directMergeAvailable: true
  }
}
