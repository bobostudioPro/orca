import { ExternalLink, GitPullRequestArrow, LoaderCircle, Unlink } from 'lucide-react'
import { Trans } from 'react-i18next'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useMountedRef } from '@/hooks/useMountedRef'
import type { GiteeConnectionStatus } from '../../../../../shared/gitee/gitee-credentials'
import {
  giteeCredentialStatus,
  giteeDisconnect
} from '@/runtime/source-control/gitee/runtime-gitee-credentials-client'
import { readIpcErrorMessage } from '@/runtime/errors/ipc-error'
import { GiteeCredentialsDialog } from './gitee-credentials-dialog'
import {
  IntegrationCardDetails,
  IntegrationCardShell
} from '../presentation/integration-card-shell'
import { usePreflightCardStatuses } from './source-control-preflight-card-status'
import { i18n } from '@/i18n/i18n'
import { useTranslate } from '@/i18n/use-translate'
import { tokenProviderStatusLabel } from './token-source-control-status'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'

const GITEE_ENV_NAMES = { tokenEnv: 'ORCA_GITEE_TOKEN' }
const GITEE_ENV_COMPONENTS = { tokenEnv: <span className="font-mono text-[11px]" /> }

export function GiteeIntegrationCard(): React.JSX.Element {
  const t = useTranslate()
  const { statuses, unavailable, host, refresh } = usePreflightCardStatuses('gitee')
  const status = unavailable ? 'unavailable' : statuses.giteeStatus
  const configured = status === 'configured'
  const target = host?.target ?? null
  const mountedRef = useMountedRef()
  const [connection, setConnection] = useState<GiteeConnectionStatus | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)
  const [disconnectError, setDisconnectError] = useState<string | null>(null)
  const loadConnection = useCallback(async () => {
    if (!target) {
      return
    }
    try {
      const next = await giteeCredentialStatus(target)
      if (mountedRef.current) {
        setConnection(next)
      }
    } catch {
      if (mountedRef.current) {
        setConnection(null)
      }
    }
  }, [mountedRef, target])
  useEffect(() => {
    void loadConnection()
  }, [loadConnection])
  const envManaged = connection?.source === 'environment'
  const storedCredential = connection?.source === 'stored'
  const account = connection?.account ?? statuses.giteeAccount
  const reloadCardState = (): void => {
    void loadConnection()
    refresh()
  }
  const handleDisconnect = async (): Promise<void> => {
    if (!target) {
      return
    }
    setDisconnecting(true)
    setDisconnectError(null)
    try {
      await giteeDisconnect(target)
    } catch (error) {
      if (mountedRef.current) {
        setDisconnectError(
          readIpcErrorMessage(error) ??
            t(
              'auto.components.settings.gitee.integration.card.disconnectFailed',
              'Could not remove the saved Gitee credential.'
            )
        )
      }
    }
    if (mountedRef.current) {
      setDisconnecting(false)
    }
    reloadCardState()
  }

  return (
    <IntegrationCardShell
      icon={<GitPullRequestArrow className="size-5" />}
      name="Gitee"
      description={
        configured
          ? account
            ? t(
                'auto.components.settings.token.source.control.integration.cards.0b5242f8a2',
                '{{value0}} · Pull requests and commit statuses',
                { value0: account }
              )
            : t(
                'auto.components.settings.token.source.control.integration.cards.52f75876be',
                'Pull requests and commit statuses for detected repositories'
              )
          : t(
              'auto.components.settings.token.source.control.integration.cards.05863d2599',
              'Pull requests and commit statuses via the Gitee REST API.'
            )
      }
      checking={status === 'checking'}
      statusTone={configured ? 'connected' : 'attention'}
      statusLabel={tokenProviderStatusLabel(
        {
          configured,
          hasAccount: Boolean(account),
          status,
          optional: true
        },
        t
      )}
      actions={
        status !== 'checking' && !envManaged && target ? (
          <Button
            variant={storedCredential ? 'outline' : 'default'}
            size="sm"
            onClick={() => setDialogOpen(true)}
          >
            {storedCredential
              ? t('auto.components.settings.gitee.integration.card.edit', 'Edit credentials')
              : t('auto.components.settings.gitee.integration.card.connect', 'Connect')}
          </Button>
        ) : null
      }
    >
      {status !== 'checking' && !configured ? (
        <IntegrationCardDetails>
          <p className="text-xs text-muted-foreground">
            {status === 'unavailable' ? (
              t(
                'auto.components.settings.token.source.control.integration.cards.0613928cb3',
                'Gitee status is not available in this runtime yet.'
              )
            ) : status === 'not-configured' ? (
              <Trans
                i18n={i18n}
                defaults={t(
                  'settings.integrations.gitee.configureTokenMessage',
                  'Public repositories are detected from their git remote. Set <tokenEnv>{{tokenEnv}}</tokenEnv> for private repositories and write actions.',
                  GITEE_ENV_NAMES
                )}
                values={GITEE_ENV_NAMES}
                components={GITEE_ENV_COMPONENTS}
              />
            ) : (
              t(
                'auto.components.settings.token.source.control.integration.cards.19fb419c12',
                'Gitee credentials are configured but could not authenticate. Check the token and repository permissions, then restart Orca if environment variables changed.'
              )
            )}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={(event) =>
                openAppHttpLink('https://gitee.com/profile/personal_access_tokens', { event })
              }
            >
              <ExternalLink className="size-3.5 mr-1.5" />
              {t(
                'auto.components.settings.token.source.control.integration.cards.1a9475dace',
                'Learn more'
              )}
            </Button>
            <Button variant="ghost" size="sm" onClick={reloadCardState}>
              {t(
                'auto.components.settings.token.source.control.integration.cards.793a06e899',
                'Re-check'
              )}
            </Button>
          </div>
        </IntegrationCardDetails>
      ) : null}
      {storedCredential ? (
        <IntegrationCardDetails>
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">
                {account ??
                  t('auto.components.settings.gitee.integration.card.fallbackName', 'Gitee')}
              </p>
              <p className="truncate text-xs text-muted-foreground">gitee.com</p>
            </div>
            <button
              onClick={() => void handleDisconnect()}
              disabled={disconnecting}
              aria-label={t(
                'auto.components.settings.gitee.integration.card.disconnect',
                'Disconnect Gitee'
              )}
              className="rounded-md p-1 text-muted-foreground/50 transition-colors hover:text-destructive"
            >
              {disconnecting ? (
                <LoaderCircle className="size-3.5 animate-spin" />
              ) : (
                <Unlink className="size-3.5" />
              )}
            </button>
          </div>
          {disconnectError ? <p className="text-xs text-destructive">{disconnectError}</p> : null}
        </IntegrationCardDetails>
      ) : null}
      {target && dialogOpen ? (
        <GiteeCredentialsDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          environmentManaged={envManaged}
          target={target}
          onConnected={reloadCardState}
        />
      ) : null}
    </IntegrationCardShell>
  )
}
