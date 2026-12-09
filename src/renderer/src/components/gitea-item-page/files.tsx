import { useMemo, useState } from 'react'
import { FileDiff, LoaderCircle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import type { GiteaPRFile } from '../../../../shared/gitea/gitea-types'

type DiffLine = {
  id: number
  kind: 'hunk' | 'add' | 'del' | 'ctx' | 'meta'
  text: string
  oldNo?: number
  newNo?: number
}

const HUNK_RE = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/

export function parseGiteaPatch(patch: string): DiffLine[] {
  const lines: DiffLine[] = []
  let oldNo = 0
  let newNo = 0
  for (const line of patch.split('\n')) {
    if (line.startsWith('@@')) {
      const match = HUNK_RE.exec(line)
      if (match) {
        oldNo = Number(match[1])
        newNo = Number(match[2])
      }
      lines.push({ id: lines.length, kind: 'hunk', text: line })
      continue
    }
    if (
      line.startsWith('+++') ||
      line.startsWith('---') ||
      line.startsWith('diff ') ||
      line.startsWith('index ') ||
      line.startsWith('\\')
    ) {
      lines.push({ id: lines.length, kind: 'meta', text: line })
      continue
    }
    if (line.startsWith('+')) {
      lines.push({ id: lines.length, kind: 'add', text: line.slice(1), newNo })
      newNo += 1
      continue
    }
    if (line.startsWith('-')) {
      lines.push({ id: lines.length, kind: 'del', text: line.slice(1), oldNo })
      oldNo += 1
      continue
    }
    lines.push({
      id: lines.length,
      kind: 'ctx',
      text: line.startsWith(' ') ? line.slice(1) : line,
      oldNo,
      newNo
    })
    oldNo += 1
    newNo += 1
  }
  return lines
}

const STATUS_LABEL: Record<GiteaPRFile['status'], string> = {
  added: 'A',
  modified: 'M',
  removed: 'D',
  renamed: 'R',
  copied: 'C',
  changed: 'C',
  unchanged: 'U'
}

function DiffPane({ file }: { file: GiteaPRFile }): React.JSX.Element {
  const t = useTranslate()
  const lines = useMemo(() => (file.patch ? parseGiteaPatch(file.patch) : []), [file.patch])
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border/60 px-3 text-[12px]">
        <FileDiff className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 truncate font-mono text-foreground" title={file.path}>
          {file.oldPath ? `${file.oldPath} → ${file.path}` : file.path}
        </span>
        <span className="shrink-0 text-status-success">+{file.additions}</span>
        <span className="shrink-0 text-destructive">-{file.deletions}</span>
      </div>
      {lines.length === 0 ? (
        <div className="px-3 py-6 text-[12px] text-muted-foreground">
          {t('auto.components.giteaItemPage.fileNoPatch', 'No diff available for this file')}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto scrollbar-sleek font-mono text-[12px] leading-5">
          {lines.map((line) => (
            <div
              key={line.id}
              className={cn(
                'flex min-w-0 whitespace-pre',
                line.kind === 'add' && 'bg-status-success/10',
                line.kind === 'del' && 'bg-destructive/10',
                line.kind === 'hunk' && 'bg-muted/40 text-muted-foreground',
                line.kind === 'meta' && 'text-muted-foreground'
              )}
            >
              <span className="w-12 shrink-0 select-none border-r border-border/40 px-2 text-right text-muted-foreground/70">
                {line.oldNo ?? ''}
              </span>
              <span className="w-12 shrink-0 select-none border-r border-border/40 px-2 text-right text-muted-foreground/70">
                {line.newNo ?? ''}
              </span>
              <span
                className={cn(
                  'w-4 shrink-0 select-none text-center',
                  line.kind === 'add' && 'text-status-success',
                  line.kind === 'del' && 'text-destructive'
                )}
              >
                {line.kind === 'add' ? '+' : line.kind === 'del' ? '-' : ''}
              </span>
              <span className="min-w-0 flex-1 pr-3">{line.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function GiteaFilesTab({
  files,
  loading,
  error,
  onRefresh
}: {
  files: GiteaPRFile[]
  loading: boolean
  error: string | null
  onRefresh: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  const selected = files.find((file) => file.path === selectedPath) ?? files[0] ?? null
  return (
    <div className="flex h-full min-h-0">
      <aside className="flex w-60 shrink-0 flex-col border-r border-border/60">
        <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border/60 px-3 text-[12px]">
          <span className="font-medium text-foreground">
            {t('auto.components.giteaItemPage.filesTitle', 'Files')}
          </span>
          <span className="text-muted-foreground">{files.length}</span>
          <Button
            variant="ghost"
            size="icon-xs"
            className="ml-auto"
            onClick={onRefresh}
            disabled={loading}
            aria-label={t('auto.components.giteaItemPage.filesRefresh', 'Refresh files')}
          >
            {loading ? (
              <LoaderCircle className="size-3.5 animate-spin" />
            ) : (
              <RefreshCw className="size-3.5" />
            )}
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-sleek p-1.5">
          {error ? (
            <div className="break-words px-2 py-2 text-[12px] text-destructive">{error}</div>
          ) : null}
          {files.length === 0 && !loading && !error ? (
            <div className="px-2 py-4 text-[12px] text-muted-foreground">
              {t('auto.components.giteaItemPage.filesEmpty', 'No changed files')}
            </div>
          ) : null}
          {files.map((file) => (
            <button
              key={file.path}
              type="button"
              onClick={() => setSelectedPath(file.path)}
              className={cn(
                'flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12px] transition-colors',
                selected?.path === file.path
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:bg-muted/50'
              )}
              title={file.path}
            >
              <span className="w-3 shrink-0 font-mono text-[11px] text-muted-foreground">
                {STATUS_LABEL[file.status]}
              </span>
              <span className="min-w-0 flex-1 truncate">{file.path}</span>
              <span className="shrink-0 text-[11px] text-status-success">+{file.additions}</span>
              <span className="shrink-0 text-[11px] text-destructive">-{file.deletions}</span>
            </button>
          ))}
        </div>
      </aside>
      {selected ? (
        <DiffPane key={selected.path} file={selected} />
      ) : (
        <div className="flex min-w-0 flex-1 items-center justify-center text-[12px] text-muted-foreground">
          {loading
            ? t('auto.components.giteaItemPage.loading', 'Loading…')
            : t('auto.components.giteaItemPage.filesEmpty', 'No changed files')}
        </div>
      )}
    </div>
  )
}
