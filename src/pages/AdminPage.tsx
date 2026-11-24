import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import { Pagination } from '@/components/Pagination'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useAuth } from '@/context/AuthContext'
import { listAccounts, setAdmin, type Account } from '@/api/admin'

export function AdminPage() {
  const { user, isLoading } = useAuth()
  const [accounts, setAccounts] = useState<Account[] | null>(null)
  const [page, setPage] = useState(1)
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 })
  const [error, setError] = useState('')
  const [pending, setPending] = useState<{ account: Account; next: boolean } | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const isAdmin = !!user?.is_admin

  useEffect(() => {
    if (!isAdmin) return
    let stale = false
    setAccounts(null)
    listAccounts(page)
      .then((res) => {
        if (stale) return
        setAccounts(res.items)
        setMeta({ total: res.total, totalPages: res.total_pages })
      })
      .catch((e) => !stale && setError(e.message))
    return () => {
      stale = true
    }
  }, [isAdmin, page])

  if (isLoading) {
    return (
      <div className="grid min-h-svh place-items-center text-muted-foreground">
        Loading…
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  if (!isAdmin) return <Navigate to="/app" replace />

  async function confirm() {
    if (!pending) return
    setSaving(true)
    setSaveError('')
    try {
      const updated = await setAdmin(pending.account.id, pending.next)
      setAccounts((list) => (list ?? []).map((a) => (a.id === updated.id ? updated : a)))
      setPending(null)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Update failed')
    } finally {
      setSaving(false)
    }
  }

  function closeDialog(open: boolean) {
    if (!open && !saving) {
      setPending(null)
      setSaveError('')
    }
  }

  return (
    <AppShell title="Admin">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Verified</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead className="text-right">Admin</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!accounts && !error
              ? Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 5 }).map((_, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : null}

            {accounts?.map((a) => {
              const isSelf = a.id === user.id
              return (
                <TableRow key={a.id}>
                  <TableCell className="font-medium">
                    {a.name}
                    {isSelf ? (
                      <Badge variant="secondary" className="ml-2">
                        You
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell>{a.email}</TableCell>
                  <TableCell>{a.email_verified ? 'Yes' : 'No'}</TableCell>
                  <TableCell>
                    {a.created_at ? new Date(a.created_at).toLocaleDateString() : '—'}
                  </TableCell>
                  <TableCell className="text-right">
                    <Switch
                      checked={a.is_admin}
                      disabled={isSelf}
                      title={isSelf ? "You can't change your own admin access" : undefined}
                      aria-label={`Admin access for ${a.name}`}
                      onCheckedChange={(next) => setPending({ account: a, next })}
                    />
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
      {accounts ? (
        <Pagination
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          onPageChange={setPage}
        />
      ) : null}

      <Dialog open={!!pending} onOpenChange={closeDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pending?.next ? 'Grant admin access?' : 'Remove admin access?'}
            </DialogTitle>
            <DialogDescription>
              {pending?.next
                ? `${pending.account.name} (${pending.account.email}) will be able to view all accounts and manage admin access.`
                : `${pending?.account.name} (${pending?.account.email}) will no longer have admin access.`}
            </DialogDescription>
          </DialogHeader>
          {saveError ? <p className="text-sm text-destructive">{saveError}</p> : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => closeDialog(false)} disabled={saving}>
              Cancel
            </Button>
            <Button
              variant={pending?.next ? 'default' : 'destructive'}
              onClick={confirm}
              disabled={saving}
            >
              {saving ? 'Saving…' : pending?.next ? 'Make admin' : 'Remove admin'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}
