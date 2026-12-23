import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  acceptInvite,
  declineInvite,
  inviteToInvestor,
  listIncomingInvites,
  listShareCandidates,
  listShares,
  revokeShare,
  type Account,
  type IncomingInvite,
  type Share,
} from '@/api/investors'

const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong')

export function ShareDialog({
  open,
  onClose,
  investorId,
  investorName,
}: {
  open: boolean
  onClose: () => void
  investorId: string
  investorName: string | null
}) {
  const [shares, setShares] = useState<Share[]>([])
  const [people, setPeople] = useState<Account[]>([])
  const [filter, setFilter] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(() => {
    listShares(investorId).then(setShares).catch((e) => toast.error(errMsg(e)))
    listShareCandidates(investorId).then(setPeople).catch((e) => toast.error(errMsg(e)))
  }, [investorId])

  useEffect(() => {
    if (open) load()
  }, [open, load])

  async function invite(p: Account) {
    setBusy(p.id)
    try {
      await inviteToInvestor(investorId, p.email)
      toast.success(`Invite sent to ${p.name}`)
      load()
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setBusy('')
    }
  }

  async function revoke(s: Share) {
    try {
      await revokeShare(investorId, s.id)
      load()
    } catch (e) {
      toast.error(errMsg(e))
    }
  }

  const f = filter.trim().toLowerCase()
  const shown = f
    ? people.filter((p) => p.name.toLowerCase().includes(f) || p.email.toLowerCase().includes(f))
    : people

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share {investorName ?? 'investor'}</DialogTitle>
          <DialogDescription>
            Pick an account to invite. Once they accept, they can view and edit this investor.
          </DialogDescription>
        </DialogHeader>
        <Input
          placeholder="Search accounts…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          aria-label="Search accounts"
        />
        {/* ~4 rows visible, the rest scrolls */}
        <ul className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-1">
          {shown.length === 0 && <li className="p-2 text-sm text-muted-foreground">No accounts to invite.</li>}
          {shown.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2 rounded px-2 py-1 text-sm hover:bg-muted/50">
              <span className="min-w-0 truncate">
                {p.name} <span className="text-muted-foreground">{p.email}</span>
              </span>
              <Button size="sm" disabled={busy === p.id} onClick={() => invite(p)}>
                {busy === p.id ? 'Inviting…' : 'Invite'}
              </Button>
            </li>
          ))}
        </ul>
        <p className="text-sm font-medium">Shared with</p>
        <ul className="max-h-40 space-y-2 overflow-y-auto">
          {shares.length === 0 && <li className="text-sm text-muted-foreground">Not shared with anyone yet.</li>}
          {shares.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="min-w-0 truncate">
                {s.name} <span className="text-muted-foreground">{s.email}</span>
              </span>
              <span className="flex items-center gap-2">
                <Badge variant={s.status === 'accepted' ? 'default' : 'secondary'}>{s.status}</Badge>
                <Button size="sm" variant="ghost" onClick={() => revoke(s)}>
                  Remove
                </Button>
              </span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}

// Pending invites for the signed-in account; accepting makes the investor appear on the board.
export function IncomingInvites({ onAccepted }: { onAccepted?: () => void }) {
  const [invites, setInvites] = useState<IncomingInvite[]>([])

  const load = useCallback(() => {
    listIncomingInvites().then(setInvites).catch(() => {})
  }, [])
  useEffect(load, [load])

  async function reply(i: IncomingInvite, accept: boolean) {
    try {
      await (accept ? acceptInvite(i.id) : declineInvite(i.id))
      load()
      if (accept) onAccepted?.()
    } catch (e) {
      toast.error(errMsg(e))
    }
  }

  if (invites.length === 0) return null
  return (
    <div className="space-y-2 rounded-md border bg-muted/40 p-3">
      <p className="text-sm font-medium">Invitations to view investors</p>
      {invites.map((i) => (
        <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>
            <b>{i.invited_by.name}</b> shared <b>{i.investor.name ?? 'an investor'}</b>
            {i.investor.pan ? ` (${i.investor.pan})` : ''}
          </span>
          <span className="flex gap-2">
            <Button size="sm" onClick={() => reply(i, true)}>
              Accept
            </Button>
            <Button size="sm" variant="ghost" onClick={() => reply(i, false)}>
              Decline
            </Button>
          </span>
        </div>
      ))}
    </div>
  )
}
