import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/context/AuthContext'
import { listPrompts, savePrompt, type PromptItem } from '@/api/prompts'

const fmt = (s: string | null) =>
  s ? new Date(s).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'

const typeLabel = (t: string) => {
  const s = t.replace(/_/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function PromptsPage() {
  const { user, isLoading } = useAuth()
  const canEdit = !!user?.is_admin
  const [items, setItems] = useState<PromptItem[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!canEdit) return
    listPrompts()
      .then(setItems)
      .catch((e) => setError(e.message))
  }, [canEdit])

  const update = (p: PromptItem) =>
    setItems((cur) => cur?.map((x) => (x.type === p.type ? p : x)) ?? cur)

  if (isLoading) return null
  if (!canEdit) return <Navigate to="/app" replace />

  return (
    <AppShell title="Prompts">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {!items && !error ? <Skeleton className="h-40" /> : null}
      {items?.map((p) => (
        <PromptRow key={p.type} item={p} canEdit={canEdit} onSaved={update} />
      ))}
    </AppShell>
  )
}

function PromptRow({
  item,
  canEdit,
  onSaved,
}: {
  item: PromptItem
  canEdit: boolean
  onSaved: (p: PromptItem) => void
}) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const empty = !item.prompt

  const startEdit = () => {
    setDraft(item.prompt ?? '')
    setEditing(true)
    setOpen(true)
  }

  const save = async () => {
    setSaving(true)
    setError('')
    try {
      onSaved(await savePrompt(item.type, draft))
      setEditing(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <CardTitle className="flex items-center gap-2">
              {typeLabel(item.type)}
              {empty ? <Badge variant="secondary">No prompt</Badge> : null}
            </CardTitle>
            <CardDescription>
              {item.type} · Updated {fmt(item.updated_at)}
            </CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={() => setOpen((o) => !o)}>
            {open ? 'Hide prompt' : 'Show prompt'}
          </Button>
          {canEdit && !editing ? (
            <Button size="sm" onClick={startEdit}>
              {empty ? 'Add prompt' : 'Edit'}
            </Button>
          ) : null}
        </div>
      </CardHeader>
      {open ? (
        <CardContent className="space-y-3">
          {editing ? (
            <>
              <textarea
                className="min-h-48 w-full rounded-md border bg-transparent p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="Write the prompt here…"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                autoFocus
              />
              {error ? <p className="text-sm text-destructive">{error}</p> : null}
              <div className="flex gap-2">
                <Button size="sm" disabled={saving || !draft.trim()} onClick={save}>
                  {saving ? 'Saving…' : 'Save'}
                </Button>
                <Button size="sm" variant="outline" disabled={saving} onClick={() => setEditing(false)}>
                  Cancel
                </Button>
              </div>
            </>
          ) : empty ? (
            <p className="text-sm text-muted-foreground">
              No prompt yet.{canEdit ? ' Use “Add prompt” to write one.' : ''}
            </p>
          ) : (
            <pre className="whitespace-pre-wrap rounded-md bg-muted p-3 text-sm">{item.prompt}</pre>
          )}
        </CardContent>
      ) : null}
    </Card>
  )
}
