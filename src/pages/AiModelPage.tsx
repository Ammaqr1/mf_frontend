import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useAuth } from '@/context/AuthContext'
import { getAiModel, saveAiModel, type AiModelSettings } from '@/api/admin'

export function AiModelPage() {
  const { user, isLoading } = useAuth()
  const isAdmin = !!user?.is_admin
  const [ai, setAi] = useState<AiModelSettings | null>(null)
  const [aiBusy, setAiBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isAdmin) return
    getAiModel()
      .then(setAi)
      .catch((e) => setError(e.message))
  }, [isAdmin])

  async function changeModel(model: string) {
    setAiBusy(true)
    setError('')
    try {
      setAi(await saveAiModel(model))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change model')
    } finally {
      setAiBusy(false)
    }
  }

  if (isLoading) {
    return (
      <div className="grid min-h-svh place-items-center text-muted-foreground">
        Loading…
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  if (!isAdmin) return <Navigate to="/app" replace />

  return (
    <AppShell title="AI model">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="space-y-4 rounded-xl border p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-medium">AI model for critic findings</p>
            <p className="text-sm text-muted-foreground">
              Used when generating the critic findings for an investor. Takes effect on
              the next generation.
            </p>
          </div>
          <Select
            value={ai?.model ?? ''}
            disabled={!ai || aiBusy}
            onValueChange={(v) => void changeModel(v)}
          >
            <SelectTrigger className="w-64" aria-label="AI model">
              <SelectValue placeholder="Loading…" />
            </SelectTrigger>
            <SelectContent>
              {ai?.models.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {ai ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Model</TableHead>
                <TableHead className="text-right">Input / 1M tokens</TableHead>
                <TableHead className="text-right">Output / 1M tokens</TableHead>
                <TableHead>Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ai.models.map((m) => (
                <TableRow
                  key={m.id}
                  className="cursor-pointer"
                  onClick={() => m.id !== ai.model && !aiBusy && void changeModel(m.id)}
                >
                  <TableCell className="font-medium">
                    {m.name}
                    <span className="ml-2 font-mono text-xs text-muted-foreground">
                      {m.id}
                    </span>
                    {m.id === ai.model ? (
                      <Badge className="ml-2">Active</Badge>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {m.input == null ? '—' : `$${m.input.toFixed(2)}`}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {m.output == null ? '—' : `$${m.output.toFixed(2)}`}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{m.note}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <Skeleton className="h-32 w-full" />
        )}
      </div>

    </AppShell>
  )
}
