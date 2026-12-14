import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { setInvestorLabels, type Label } from '@/api/labels'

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

const MAX_DOTS = 4

// Fixed-height compact view for table rows: colour dots only (never wraps, so row
// alignment is unaffected); hovering shows the label names.
export function LabelDots({ labels }: { labels: Label[] }) {
  if (labels.length === 0) return <span className="text-xs text-muted-foreground">—</span>
  const shown = labels.slice(0, MAX_DOTS)
  const extra = labels.length - shown.length
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex h-5 cursor-default items-center">
          {shown.map((l, i) => (
            <i
              key={l.id}
              className={`size-3.5 rounded-full border-2 border-background ${i > 0 ? '-ml-1' : ''}`}
              style={{ background: l.color }}
            />
          ))}
          {extra > 0 && <span className="ml-1 text-xs text-muted-foreground">+{extra}</span>}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={6}>
        <ul className="space-y-1">
          {labels.map((l) => (
            <li key={l.id} className="flex items-center gap-2">
              <i className="size-2.5 rounded-full" style={{ background: l.color }} />
              {l.name}
            </li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  )
}

const errMsg = (e: unknown, fallback: string) =>
  e instanceof Error && e.message.length <= 120 ? e.message : fallback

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
            <li className="text-sm text-muted-foreground">No labels yet — create some on the Labels page first.</li>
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
