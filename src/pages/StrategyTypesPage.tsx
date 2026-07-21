import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import {
  AlertCircleIcon,
  Link2Icon,
  PlusIcon,
  Trash2Icon,
} from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { listAccounts, type Account } from '@/api/accounts'
import {
  createStrategyType,
  deleteStrategyType,
  listStrategyTypes,
  setStrategyTypeAccounts,
  updateStrategyType,
  type StrategyType,
} from '@/api/strategyTypes'
import { useAuth } from '@/context/AuthContext'

export function StrategyTypesPage() {
  const navigate = useNavigate()
  const { user, isLoading } = useAuth()
  const [items, setItems] = useState<StrategyType[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [name, setName] = useState('')
  const [type, setType] = useState('')
  const [error, setError] = useState('')
  const [loadingList, setLoadingList] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [open, setOpen] = useState(false)

  const [linkTarget, setLinkTarget] = useState<StrategyType | null>(null)
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([])
  const [savingLinks, setSavingLinks] = useState(false)
  const [loadingAccounts, setLoadingAccounts] = useState(false)

  const refresh = useCallback(async () => {
    setLoadingList(true)
    setError('')
    try {
      const data = await listStrategyTypes()
      setItems(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load strategy types')
    } finally {
      setLoadingList(false)
    }
  }, [])

  useEffect(() => {
    if (user) {
      void refresh()
    }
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
    setSubmitting(true)
    try {
      await createStrategyType(name.trim(), type.trim() || undefined)
      setName('')
      setType('')
      setOpen(false)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create strategy type')
    } finally {
      setSubmitting(false)
    }
  }

  async function onDelete(id: string) {
    setError('')
    setDeletingId(id)
    try {
      await deleteStrategyType(id)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete strategy type')
    } finally {
      setDeletingId(null)
    }
  }

  async function onToggleActive(item: StrategyType, next: boolean) {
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
      const updated = await updateStrategyType(item.id, { is_active: next })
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

  async function openLinkAccounts(item: StrategyType) {
    setError('')
    setLinkTarget(item)
    setSelectedAccountIds(item.account_ids ?? [])
    setLoadingAccounts(true)
    try {
      const data = await listAccounts()
      setAccounts(data)
    } catch (err) {
      setLinkTarget(null)
      setError(err instanceof Error ? err.message : 'Failed to load accounts')
    } finally {
      setLoadingAccounts(false)
    }
  }

  function toggleAccount(accountId: string, checked: boolean) {
    setSelectedAccountIds((prev) => {
      if (checked) {
        return prev.includes(accountId) ? prev : [...prev, accountId]
      }
      return prev.filter((id) => id !== accountId)
    })
  }

  async function onSaveLinkedAccounts() {
    if (!linkTarget) return
    setError('')
    setSavingLinks(true)
    try {
      const updated = await setStrategyTypeAccounts(
        linkTarget.id,
        selectedAccountIds,
      )
      setItems((prev) =>
        prev.map((row) => (row.id === updated.id ? { ...row, ...updated } : row)),
      )
      setLinkTarget(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to link accounts')
    } finally {
      setSavingLinks(false)
    }
  }

  return (
    <AppShell title="Strategy types">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {loadingList
            ? 'Loading…'
            : items.length === 0
              ? 'No strategy types yet'
              : `${items.length} type${items.length === 1 ? '' : 's'}`}
        </p>

        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerTrigger asChild>
            <Button>
              <PlusIcon />
              New
            </Button>
          </DrawerTrigger>
          <DrawerContent>
            <form onSubmit={onSubmit} className="mx-auto w-full max-w-md">
              <DrawerHeader>
                <DrawerTitle>New strategy type</DrawerTitle>
              </DrawerHeader>
              <div className="grid gap-3 px-4">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Name"
                  required
                  autoFocus
                />
                <Input
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  placeholder="Type (optional)"
                />
              </div>
              <DrawerFooter>
                <Button type="submit" disabled={submitting}>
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const linkedCount = item.account_ids?.length ?? 0
          return (
            <Card
              key={item.id}
              className={cn(
                'h-full cursor-pointer transition-[opacity,background-color,border-color] hover:bg-muted/30',
                !item.is_active && 'border-dashed bg-muted/50 opacity-70',
              )}
              onClick={() => navigate(`/app/strategy-types/${item.id}/strategies`)}
            >
              <CardHeader className="flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={cn(
                      'min-w-0 transition-[filter,opacity]',
                      !item.is_active && 'opacity-60 blur-[1.5px]',
                    )}
                  >
                    <CardTitle>{item.name}</CardTitle>
                    <CardDescription className="min-h-5 capitalize">
                      {item.type || '\u00A0'}
                    </CardDescription>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {linkedCount === 0
                        ? 'No accounts linked'
                        : `${linkedCount} account${linkedCount === 1 ? '' : 's'} linked`}
                    </p>
                  </div>
                  <div
                    className="flex shrink-0 items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                  >
                    <span className="text-xs text-muted-foreground">
                      {item.is_active ? 'Active' : 'Off'}
                    </span>
                    <Switch
                      checked={item.is_active}
                      disabled={togglingId !== null}
                      onCheckedChange={(checked) => {
                        void onToggleActive(item, checked)
                      }}
                      aria-label={`Toggle ${item.name} active`}
                    />
                  </div>
                </div>
              </CardHeader>
              <CardFooter className="mt-auto justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation()
                    void openLinkAccounts(item)
                  }}
                  aria-label={`Link accounts to ${item.name}`}
                >
                  <Link2Icon />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation()
                    void onDelete(item.id)
                  }}
                  disabled={deletingId === item.id}
                  aria-label={`Delete ${item.name}`}
                >
                  <Trash2Icon />
                </Button>
              </CardFooter>
            </Card>
          )
        })}
      </div>

      <Drawer
        open={linkTarget !== null}
        onOpenChange={(next) => {
          if (!next) setLinkTarget(null)
        }}
      >
        <DrawerContent>
          <div className="mx-auto w-full max-w-md">
            <DrawerHeader>
              <DrawerTitle>
                Link accounts
                {linkTarget ? ` — ${linkTarget.name}` : ''}
              </DrawerTitle>
            </DrawerHeader>
            <div className="grid max-h-[50vh] gap-2 overflow-y-auto px-4">
              {loadingAccounts ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Loading accounts…
                </p>
              ) : accounts.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No accounts yet. Create accounts first.
                </p>
              ) : (
                accounts.map((account) => {
                  const checked = selectedAccountIds.includes(account.id)
                  return (
                    <label
                      key={account.id}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2.5 hover:bg-muted/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{account.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {account.broker || 'No broker'}
                          {account.is_active ? '' : ' · inactive'}
                        </p>
                      </div>
                      <Switch
                        checked={checked}
                        onCheckedChange={(next) => toggleAccount(account.id, next)}
                        aria-label={`Link ${account.name}`}
                      />
                    </label>
                  )
                })
              )}
            </div>
            <DrawerFooter>
              <Button
                type="button"
                disabled={savingLinks || loadingAccounts || accounts.length === 0}
                onClick={() => void onSaveLinkedAccounts()}
              >
                {savingLinks
                  ? 'Saving…'
                  : `Save (${selectedAccountIds.length} selected)`}
              </Button>
              <DrawerClose asChild>
                <Button type="button" variant="outline" disabled={savingLinks}>
                  Cancel
                </Button>
              </DrawerClose>
            </DrawerFooter>
          </div>
        </DrawerContent>
      </Drawer>
    </AppShell>
  )
}
