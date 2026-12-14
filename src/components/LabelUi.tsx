import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { createLabel, deleteLabel, setInvestorLabels, type Label } from '@/api/labels'

export const LABEL_COLORS = ['#6366f1', '#ef4444', '#f59e0b', '#10b981', '#06b6d4', '#ec4899', '#8b5cf6', '#64748b']

export function LabelChip({ label }: { label: Label }) {
  return (
    <span
      className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium"
      style={{ borderColor: label.color, background: `${label.color}26`, color: label.color }}
    >
      {label.name}
    </span>
  )
}

const errMsg = (e: unknown, fallback: string) =>
  e instanceof Error && e.message.length <= 120 ? e.message : fallback

// Create / delete the caller's own labels.
export function ManageLabelsDialog({
  open,
  labels,
  onClose,
  onChanged,
}: {
  open: boolean
  labels: Label[]
  onClose: () => void
  onChanged: () => void
}) {
  const [name, setName] = useState('')
  const [color, setColor] = useState(LABEL_COLORS[0])
  const [busy, setBusy] = useState(false)

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    try {
      await createLabel(name.trim(), color)
      setName('')
      onChanged()
    } catch (err) {
      toast.error(errMsg(err, 'Could not create label'))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (l: Label) => {
    if (!window.confirm(`Delete label "${l.name}"? It is removed from every investor.`)) return
    try {
      await deleteLabel(l.id)
      onChanged()
    } catch (err) {
      toast.error(errMsg(err, 'Could not delete label'))
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Labels</DialogTitle>
          <DialogDescription>Create labels, then attach them to investors on the Main board.</DialogDescription>
        </DialogHeader>
        <form onSubmit={add} className="space-y-3">
          <div className="flex gap-2">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              placeholder="New label name"
              aria-label="Label name"
            />
            <Button type="submit" disabled={busy || !name.trim()}>
              Add
            </Button>
          </div>
          <div className="flex gap-2">
            {LABEL_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Colour ${c}`}
                className={`size-6 rounded-full border-2 ${color === c ? 'border-foreground' : 'border-transparent'}`}
                style={{ background: c }}
              />
            ))}
          </div>
        </form>
        <ul className="max-h-60 space-y-2 overflow-y-auto">
          {labels.length === 0 && <li className="text-sm text-muted-foreground">No labels yet.</li>}
          {labels.map((l) => (
            <li key={l.id} className="flex items-center justify-between">
              <LabelChip label={l} />
              <Button size="icon" variant="ghost" className="size-7" onClick={() => remove(l)} aria-label={`Delete ${l.name}`}>
                <Trash2 className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}

// Tick which of the caller's labels are on one investor.
export function AssignLabelsDialog({
  investor,
  labels,
  onClose,
  onSaved,
}: {
  investor: { id: string; name: string | null; labels: Label[] } | null
  labels: Label[]
  onClose: () => void
  onSaved: (investorId: string, labels: Label[]) => void
}) {
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (investor) setPicked(new Set(investor.labels.map((l) => l.id)))
  }, [investor])

  const toggle = (id: string) =>
    setPicked((p) => {
      const n = new Set(p)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const save = async () => {
    if (!investor) return
    setSaving(true)
    try {
      onSaved(investor.id, await setInvestorLabels(investor.id, [...picked]))
      onClose()
    } catch (err) {
      toast.error(errMsg(err, 'Could not save labels'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={!!investor} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Labels for {investor?.name ?? 'investor'}</DialogTitle>
          <DialogDescription>Tick the labels to attach.</DialogDescription>
        </DialogHeader>
        <ul className="max-h-72 space-y-2 overflow-y-auto">
          {labels.length === 0 && (
            <li className="text-sm text-muted-foreground">No labels yet — create one with the Labels button first.</li>
          )}
          {labels.map((l) => (
            <li key={l.id}>
              <label className="flex cursor-pointer items-center gap-3">
                <input type="checkbox" checked={picked.has(l.id)} onChange={() => toggle(l.id)} />
                <LabelChip label={l} />
              </label>
            </li>
          ))}
        </ul>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={saving || labels.length === 0} onClick={save}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
