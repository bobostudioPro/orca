import { describe, expect, it } from 'vitest'
import type { HostedReviewInfo } from '../../../../../../shared/source-control/hosted-review/hosted-review-contracts'
import { selectChecksPanelReview } from './checks-panel-review'

const giteaReview: HostedReviewInfo = {
  provider: 'gitea',
  number: 3,
  title: 'Forgejo change',
  state: 'open',
  url: 'https://git.example.com/owner/repo/pulls/3',
  status: 'success',
  updatedAt: '',
  mergeable: 'MERGEABLE'
}

function select(hostedReview: HostedReviewInfo | null) {
  return selectChecksPanelReview({
    hostedReview,
    pr: null,
    linkedPR: null,
    suppressedGitHubPR: null,
    linkedGitLabMR: null,
    linkedBitbucketPR: null,
    linkedAzureDevOpsPR: null,
    linkedGiteaPR: null,
    linkedGiteePR: null,
    linkedCnbPR: null
  })
}

describe('selectChecksPanelReview', () => {
  it('promotes a Gitea / Forgejo hosted review into the panel', () => {
    expect(select(giteaReview)).toBe(giteaReview)
  })

  it('promotes a CNB hosted review into the panel', () => {
    const cnbReview: HostedReviewInfo = { ...giteaReview, provider: 'cnb' }
    expect(select(cnbReview)).toBe(cnbReview)
  })

  it('promotes a Gitee hosted review into the panel', () => {
    const giteeReview: HostedReviewInfo = {
      ...giteaReview,
      provider: 'gitee',
      url: 'https://gitee.com/acme/pagecat/pulls/3'
    }
    expect(select(giteeReview)).toBe(giteeReview)
  })

  it('still hides providers whose details the panel cannot read', () => {
    const bitbucketReview: HostedReviewInfo = { ...giteaReview, provider: 'bitbucket' }
    expect(select(bitbucketReview)).toBeNull()
  })
})
