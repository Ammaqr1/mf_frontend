import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { AlertCircleIcon, ArrowLeftIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  createAccount,
  deleteAccount,
  listAccounts,
  updateAccount,
  type Account,
  type AccountCreatePayload,
} from '@/api/accounts'
import { useAuth } from '@/context/AuthContext'

const EMPTY_FORM: AccountCreatePayload = {
  name: '',
  broker: '',
  login: '',
  password: '',
  server: '',
}

function formatDate(value: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString()
}

export function AccountsPage() {
  const { user, isLoading } = useAuth()
  const [items, setItems] = useState<Account[]>([])
  const [form, setForm] = useState<AccountCreatePayload>(EMPTY_FORM)
  const [error, setError] = useState('')
  const [loadingList, setLoadingList] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [open, setOpen] = useState(false)

  const refresh = useCallback(async () => {
    setLoadingList(true)
    setError('')
    try {
      const data = await listAccounts()
      setItems(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load accounts')
    } finally {
      setLoadingList(false)
    }
  }, [])

  useEffect(() => {
    if (user) void refresh()
  }, [user, refresh])

  if (isLoading) {
    return (
      <div className="grid min-h-svh place-items-center text-muted-foreground">
        Loading…
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')

    if (!form.name.trim() || !form.broker.trim() || !form.login.trim() || !form.password || !form.server.trim()) {
      setError('All fields are required')
      return
    }

    setSubmitting(true)
    try {
      await createAccount({
        name: form.name.trim(),
        broker: form.broker.trim(),
        login: form.login.trim(),
        password: form.password,
        server: form.server.trim(),
      })
      setForm(EMPTY_FORM)
      setOpen(false)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create account')
    } finally {
      setSubmitting(false)
    }
  }

  async function onDelete(id: string) {
    setError('')
    setDeletingId(id)
    try {
      await deleteAccount(id)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete account')
    } finally {
      setDeletingId(null)
    }
  }

  async function onToggleActive(item: Account, next: boolean) {
    if (togglingId !== null) return
    if (next === item.is_active) return

    setError('')
    setTogglingId(item.id)
    const previous = items
    setItems((prev) =>
      prev.map((row) =>
        row.id === item.id ? { ...row, is_active: next } : row,
      ),
    )

    try {
      const updated = await updateAccount(item.id, { is_active: next })
      setItems((prev) =>
        prev.map((row) => (row.id === updated.id ? { ...row, ...updated } : row)),
      )
    } catch (err) {
      setItems(previous)
      setError(err instanceof Error ? err.message : 'Failed to update status')
    } finally {
      setTogglingId(null)
    }
  }

  return (
    <AppShell title="Accounts">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link to="/app" aria-label="Back to dashboard">
              <ArrowLeftIcon />
            </Link>
          </Button>
          <p className="text-sm text-muted-foreground">
            {loadingList
              ? 'Loading…'
              : items.length === 0
                ? 'No accounts yet'
                : `${items.length} account${items.length === 1 ? '' : 's'}`}
          </p>
        </div>

        <Drawer
          open={open}
          onOpenChange={(next) => {
            setOpen(next)
            if (!next) setForm(EMPTY_FORM)
          }}
        >
          <DrawerTrigger asChild>
            <Button>
              <PlusIcon />
              New
            </Button>
          </DrawerTrigger>
          <DrawerContent>
            <form onSubmit={onSubmit} className="mx-auto w-full max-w-md">
              <DrawerHeader>
                <DrawerTitle>New account</DrawerTitle>
              </DrawerHeader>
              <div className="grid gap-3 px-4">
                <div className="grid gap-1.5">
                  <Label htmlFor="account-name">Name</Label>
                  <Input
                    id="account-name"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="My MT5 account"
                    required
                    autoFocus
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="account-broker">Broker</Label>
                  <Input
                    id="account-broker"
                    value={form.broker}
                    onChange={(e) => setForm((p) => ({ ...p, broker: e.target.value }))}
                    placeholder="Broker name"
                    required
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="account-login">Login</Label>
                  <Input
                    id="account-login"
                    value={form.login}
                    onChange={(e) => setForm((p) => ({ ...p, login: e.target.value }))}
                    placeholder="MT5 login"
                    required
                    autoComplete="off"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="account-password">Password</Label>
                  <PasswordInput
                    id="account-password"
                    value={form.password}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, password: e.target.value }))
                    }
                    placeholder="MT5 password"
                    required
                    autoComplete="new-password"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="account-server">Server</Label>
                  <Input
                    id="account-server"
                    value={form.server}
                    onChange={(e) => setForm((p) => ({ ...p, server: e.target.value }))}
                    placeholder="BrokerServer-Demo"
                    required
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Login, password, and server are encrypted on the server. New
                  accounts start inactive.
                </p>
              </div>
              <DrawerFooter>
                <Button
                  type="submit"
                  disabled={
                    submitting ||
                    !form.name.trim() ||
                    !form.broker.trim() ||
                    !form.login.trim() ||
                    !form.password ||
                    !form.server.trim()
                  }
                >
                  {submitting ? 'Creating…' : 'Create'}
                </Button>
                <DrawerClose asChild>
                  <Button type="button" variant="outline">
                    Cancel
                  </Button>
                </DrawerClose>
              </DrawerFooter>
            </form>
          </DrawerContent>
        </Drawer>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Broker</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Active</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 && !loadingList ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                  No accounts yet. Click New to add trading credentials.
                </TableCell>
              </TableRow>
            ) : (
              items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell>{item.broker}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(item.created_at)}
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={item.is_active}
                      disabled={togglingId !== null}
                      onCheckedChange={(checked) => {
                        if (checked === item.is_active) return
                        void onToggleActive(item, checked)
                      }}
                      aria-label={`Toggle ${item.name} active`}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => void onDelete(item.id)}
                      disabled={deletingId === item.id}
                      aria-label={`Delete ${item.name}`}
                    >
                      <Trash2Icon />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </AppShell>
  )
}
