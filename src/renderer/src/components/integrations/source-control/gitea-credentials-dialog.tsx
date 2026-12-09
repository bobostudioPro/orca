import { useId, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { useMountedRef } from '@/hooks/useMountedRef'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { DialogCancel, DialogError } from '@/components/ui/dialog-parts'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { giteaConnect } from '@/runtime/source-control/gitea/runtime-gitea-credentials-client'
import { preventOutsideDismissWhenDirty } from '@/lib/overlay-interaction/outside-dismiss-guard'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { useTranslate } from '@/i18n/use-translate'

const API_TOKEN_DOCS_URL = 'https://docs.gitea.com/next/development/api-usage'

type ConnectState = 'idle' | 'connecting' | 'error'

type GiteaCredentialsDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Latest stored server URL, used to prefill when editing. */
  initialBaseUrl?: string | null
  /** Env vars win over stored credentials, so saving here would have no effect. */
  environmentManaged?: boolean
  /** The host the card shows; secrets go only there, never to another host. */
  target: RuntimeClientTarget
  onConnected?: () => void
}

export function GiteaCredentialsDialog({
  open,
  onOpenChange,
  initialBaseUrl,
  environmentManaged = false,
  target,
  onConnected
}: GiteaCredentialsDialogProps): React.JSX.Element {
  const t = useTranslate()
  const mountedRef = useMountedRef()
  const baseUrlId = useId()
  const tokenId = useId()
  const errorId = useId()

  const [baseUrl, setBaseUrl] = useState(initialBaseUrl ?? '')
  const [token, setToken] = useState('')
  const [connectState, setConnectState] = useState<ConnectState>('idle')
  const [connectError, setConnectError] = useState<string | null>(null)

  const locked = environmentManaged
  const connecting = connectState === 'connecting'
  const canSubmit = !locked && !connecting && Boolean(baseUrl.trim()) && Boolean(token.trim())
  const remoteRuntime = target.kind === 'environment'

  const clearErrorOnEdit = (): void => {
    if (connectState === 'error') {
      setConnectState('idle')
      setConnectError(null)
    }
  }

  const handleOpenChange = (nextOpen: boolean): void => {
    if (!connecting) {
      onOpenChange(nextOpen)
    }
  }

  const isDraftDirty = (): boolean => baseUrl !== (initialBaseUrl ?? '') || token !== ''
  const guardOutsideDismiss = preventOutsideDismissWhenDirty(isDraftDirty)

  const connectErrorText = (reason: 'invalidInput' | 'rejected' | 'unreachable'): string =>
    reason === 'invalidInput'
      ? t(
          'auto.components.settings.gitea.credentials.dialog.invalidInput',
          'Enter a Gitea / Forgejo server URL and API token.'
        )
      : reason === 'rejected'
        ? t(
            'auto.components.settings.gitea.credentials.dialog.rejected',
            'Gitea / Forgejo rejected this token. Check its repository permissions and try again.'
          )
        : t(
            'auto.components.settings.gitea.credentials.dialog.unreachable',
            'Could not reach this Gitea / Forgejo server. Check the URL and your network.'
          )

  const handleConnect = async (): Promise<void> => {
    if (!canSubmit) {
      return
    }
    setConnectState('connecting')
    setConnectError(null)
    try {
      const result = await giteaConnect(target, {
        baseUrl: baseUrl.trim(),
        token: token.trim()
      })
      if (!mountedRef.current) {
        return
      }
      if (result.ok) {
        setToken('')
        setConnectState('idle')
        onOpenChange(false)
        onConnected?.()
        return
      }
      setConnectState('error')
      setConnectError(connectErrorText(result.reason))
    } catch (error) {
      if (mountedRef.current) {
        setConnectState('error')
        setConnectError(
          error instanceof Error
            ? error.message
            : t(
                'auto.components.settings.gitea.credentials.dialog.connectFailed',
                'Connection failed'
              )
        )
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        size="form"
        scrollable
        busy={connecting}
        onPointerDownOutside={guardOutsideDismiss}
        onInteractOutside={guardOutsideDismiss}
        onKeyDown={(event) => {
          if (!(event.target instanceof HTMLInputElement)) {
            return
          }
          if (event.key === 'Enter' && canSubmit) {
            event.preventDefault()
            void handleConnect()
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {t(
              'auto.components.settings.gitea.credentials.dialog.title',
              'Connect Gitea / Forgejo'
            )}
          </DialogTitle>
          {locked ? (
            <DialogDescription>
              {t(
                'auto.components.settings.gitea.credentials.dialog.environmentManagedLine',
                'Set by ORCA_GITEA_TOKEN. Unset it to save a token here.'
              )}
            </DialogDescription>
          ) : remoteRuntime ? (
            <DialogDescription>
              {t(
                'auto.components.settings.gitea.credentials.dialog.savedOnSelectedServer',
                'Sent to the selected server and stored there, encrypted when it supports it.'
              )}
            </DialogDescription>
          ) : null}
        </DialogHeader>
        {locked ? null : (
          <div className="flex min-w-0 flex-col gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor={baseUrlId} variant="dialog-field">
                {t('auto.components.settings.gitea.credentials.dialog.serverUrl', 'Server URL')}
              </Label>
              <Input
                id={baseUrlId}
                autoFocus
                type="url"
                placeholder={t(
                  'auto.components.settings.gitea.credentials.dialog.serverUrlPlaceholder',
                  'https://git.example.com'
                )}
                value={baseUrl}
                onChange={(event) => {
                  setBaseUrl(event.target.value)
                  clearErrorOnEdit()
                }}
                disabled={connecting}
              />
            </div>
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={tokenId} variant="dialog-field">
                  {t('auto.components.settings.gitea.credentials.dialog.apiToken', 'API token')}
                </Label>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-sm text-xs font-normal text-muted-foreground underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={(event) => openAppHttpLink(API_TOKEN_DOCS_URL, { event })}
                >
                  {t('auto.components.settings.gitea.credentials.dialog.createToken', 'Create one')}
                  <ExternalLink className="size-3" aria-hidden="true" />
                </button>
              </div>
              <Input
                id={tokenId}
                type="password"
                placeholder={t(
                  'auto.components.settings.gitea.credentials.dialog.apiTokenPlaceholder',
                  'Personal access token'
                )}
                value={token}
                onChange={(event) => {
                  setToken(event.target.value)
                  clearErrorOnEdit()
                }}
                disabled={connecting}
                aria-invalid={connectState === 'error'}
                aria-describedby={connectState === 'error' ? errorId : undefined}
              />
              <p className="text-xs text-muted-foreground">
                {t(
                  'auto.components.settings.gitea.credentials.dialog.tokenNeeds',
                  'Needs read access to pull requests and commit statuses; write access enables comments and merges.'
                )}
              </p>
            </div>
          </div>
        )}
        {connectState === 'error' && connectError ? (
          <DialogError id={errorId}>{connectError}</DialogError>
        ) : null}
        <DialogFooter>
          <DialogCancel>
            {locked
              ? t('auto.components.settings.gitea.credentials.dialog.close', 'Close')
              : t('auto.components.settings.gitea.credentials.dialog.cancel', 'Cancel')}
          </DialogCancel>
          {locked ? null : (
            <Button size="sm" onClick={() => void handleConnect()} disabled={!canSubmit}>
              {connecting
                ? t(
                    'auto.components.settings.gitea.credentials.dialog.verifyingEllipsis',
                    'Verifying…'
                  )
                : t('auto.components.settings.gitea.credentials.dialog.connect', 'Connect')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
