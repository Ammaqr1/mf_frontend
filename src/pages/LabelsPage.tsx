import { useEffect, useState } from 'react'
import { Plus, Trash2, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { AppShell } from '@/components/AppShell'
import { LABEL_COLORS, LabelChip } from '@/components/LabelUi'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { createLabel, deleteLabel, listLabels, type Label } from '@/api/labels'

const errMsg = (e: unknown, fallback: string) =>
  e instanceof Error && e.message.length <= 120 ? e.message : fallback

const HEX = /^#[0-9a-fA-F]{6}$/

const fmtDate = (s?: string | null) =>
  s ? new Date(s).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

export function LabelsPage() {
  const [labels, setLabels] = useState<Label[] | null>(null)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [color, setColor] = useState(LABEL_COLORS[0])
  const [hexText, setHexText] = useState(LABEL_COLORS[0]) // what is typed in the hex box
  const [busy, setBusy] = useState(false)
  const [toDelete, setToDelete] = useState<Label | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = () =>
    listLabels()
      .then(setLabels)
      .catch((e) => {
        setLabels([])
        toast.error(errMsg(e, 'Could not load labels'))
      })

  useEffect(() => {
    void load()
  }, [])

  const pickColor = (c: string) => {
    setColor(c)
    setHexText(c)
  }

  const openCreate = () => {
    setName('')
    pickColor(LABEL_COLORS[0])
    setOpen(true)
  }

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    try {
      await createLabel(name.trim(), color)
      setOpen(false)
      await load()
      toast.success('Label created')
    } catch (err) {
      toast.error(errMsg(err, 'Could not create label'))
    } finally {
      setBusy(false)
    }
  }

  const confirmDelete = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      await deleteLabel(toDelete.id)
      setToDelete(null)
      await load()
      toast.success('Label deleted')
    } catch (err) {
      toast.error(errMsg(err, 'Could not delete label'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AppShell
      title="Labels"
      actions={
        <Button size="icon" onClick={openCreate} aria-label="Create label" title="Create label">
          <Plus />
        </Button>
      }
    >
      <Dialog open={open} onOpenChange={(o) => !busy && setOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create label</DialogTitle>
            <DialogDescription>
              Labels are private to you. Attach them to investors from the Main board.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={add} className="space-y-4">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              autoFocus
              placeholder="Label name"
              aria-label="Label name"
            />
            <div className="flex items-center justify-between gap-3">
              <div className="flex gap-2">
                {LABEL_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => pickColor(c)}
                    aria-label={`Colour ${c}`}
                    className={`size-6 rounded-full border-2 ${color === c ? 'border-foreground' : 'border-transparent'}`}
                    style={{ background: c }}
                  />
                ))}
              </div>
              {name.trim() && <LabelChip label={{ id: 'preview', name: name.trim(), color }} />}
            </div>
            <div className="flex items-center gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="color"
                  value={color}
                  onChange={(e) => pickColor(e.target.value)}
                  aria-label="Pick any colour"
                  className="size-8 cursor-pointer rounded border bg-transparent p-0.5"
                />
                Custom colour
              </label>
              <Input
                value={hexText}
                onChange={(e) => {
                  const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`
                  setHexText(v)
                  if (HEX.test(v)) setColor(v.toLowerCase())
                }}
                maxLength={7}
                spellCheck={false}
                aria-label="Hex colour"
                aria-invalid={!HEX.test(hexText)}
                placeholder="#6366f1"
                className="w-28 font-mono"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy || !name.trim()}>
                {busy ? 'Creating…' : 'Create'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!toDelete} onOpenChange={(o) => !o && !deleting && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <TriangleAlert className="size-5" /> Delete label?
            </DialogTitle>
            <DialogDescription>
              {toDelete && <LabelChip label={toDelete} />}
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            Warning: this permanently removes the label from every investor it is attached to
            on the Main board. This cannot be undone.
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" disabled={deleting} onClick={() => setToDelete(null)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={deleting} onClick={confirmDelete}>
              {deleting ? 'Deleting…' : 'Delete label'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Label</TableHead>
              <TableHead>Colour</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="w-16 text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {labels === null
              ? Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 4 }).map((_, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : null}

            {labels?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="py-10 text-center text-muted-foreground">
                  No labels yet. Use the + button to create one.
                </TableCell>
              </TableRow>
            ) : null}

            {labels?.map((l) => (
              <TableRow key={l.id}>
                <TableCell>
                  <LabelChip label={l} />
                </TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-2">
                    <i className="size-3.5 rounded-full" style={{ background: l.color }} />
                    <span className="font-mono text-xs text-muted-foreground">{l.color}</span>
                  </span>
                </TableCell>
                <TableCell>{fmtDate(l.created_at)}</TableCell>
                <TableCell className="text-right">
                  <Button size="icon" variant="ghost" className="size-8" onClick={() => setToDelete(l)} aria-label={`Delete ${l.name}`}>
                    <Trash2 className="size-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </AppShell>
  )
}
