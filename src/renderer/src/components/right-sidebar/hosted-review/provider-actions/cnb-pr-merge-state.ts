import type { HostedReviewInfo } from '../../../../../../shared/source-control/hosted-review/hosted-review-contracts'
import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'

type CnbPRMergeStateReview = Pick<HostedReviewInfo, 'state' | 'mergeable'>

type MergePresentation = {
  label: string
  tooltip: string
  directMergeAvailable: boolean
}

/** CNB reports mergeability as a boolean; the server rejects a blocked merge. */
export function presentCnbPRMergeState(
  review: CnbPRMergeStateReview,
  t: Translate = translate
): MergePresentation {
  if (review.state === 'merged') {
    return {
      label: t('auto.components.right.sidebar.cnb.merge.state.merged', 'Merged'),
      tooltip: t(
        'auto.components.right.sidebar.cnb.merge.state.mergedTooltip',
        'This pull request is already merged'
      ),
      directMergeAvailable: false
    }
  }
  if (review.state === 'closed') {
    return {
      label: t('auto.components.right.sidebar.cnb.merge.state.closed', 'Closed'),
      tooltip: t(
        'auto.components.right.sidebar.cnb.merge.state.closedTooltip',
        'This pull request is closed'
      ),
      directMergeAvailable: false
    }
  }
  if (review.state === 'draft') {
    return {
      label: t('auto.components.right.sidebar.cnb.merge.state.draft', 'Draft'),
      tooltip: t(
        'auto.components.right.sidebar.cnb.merge.state.draftTooltip',
        'Mark this pull request ready for review before merging'
      ),
      directMergeAvailable: false
    }
  }
  if (review.mergeable === 'CONFLICTING') {
    return {
      label: t('auto.components.right.sidebar.cnb.merge.state.conflicts', 'Conflicts'),
      tooltip: t(
        'auto.components.right.sidebar.cnb.merge.state.conflictsTooltip',
        'CNB reports merge conflicts'
      ),
      directMergeAvailable: false
    }
  }
  if (review.mergeable === 'UNKNOWN') {
    return {
      label: t('auto.components.right.sidebar.cnb.merge.state.checking', 'Checking'),
      tooltip: t(
        'auto.components.right.sidebar.cnb.merge.state.checkingTooltip',
        'CNB is still computing mergeability'
      ),
      directMergeAvailable: false
    }
  }
  return {
    label: t('auto.components.right.sidebar.cnb.merge.state.mergeable', 'Able to merge'),
    tooltip: t(
      'auto.components.right.sidebar.cnb.merge.state.mergeableTooltip',
      'CNB says this pull request can merge'
    ),
    directMergeAvailable: true
  }
}
