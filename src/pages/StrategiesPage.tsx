import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { AlertCircleIcon, ArrowLeftIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  createStrategy,
  deleteStrategy,
  listStrategies,
  updateStrategy,
  type Strategy,
  type StrategyPayload,
} from '@/api/strategies'
import { getStrategyType } from '@/api/strategyTypes'
import { useAuth } from '@/context/AuthContext'

type SideFilter = 'all' | 'buy' | 'sell'

const EMPTY_FORM: StrategyPayload = {
  name: '',
  symbol: '',
  type: 'buy',
  is_active: true,
  average_gain: '',
  take_profit: '',
  volume: '',
  volume_increment: '',
  volume_threshold: '',
  volume_base: '',
}

function toForm(strategy: Strategy): StrategyPayload {
  return {
    name: strategy.name,
    symbol: strategy.symbol,
    type: strategy.type === 'sell' ? 'sell' : 'buy',
    is_active: strategy.is_active,
    average_gain: String(strategy.average_gain),
    take_profit: String(strategy.take_profit),
    volume: String(strategy.volume),
    volume_increment: String(strategy.volume_increment),
    volume_threshold: String(strategy.volume_threshold),
    volume_base: String(strategy.volume_base),
  }
}

export function StrategiesPage() {
  const { strategyTypeId } = useParams()
  const typeId = strategyTypeId ?? ""
  const { user, isLoading } = useAuth()

  const [typeName, setTypeName] = useState('')
  const [items, setItems] = useState<Strategy[]>([])
  const [error, setError] = useState('')
  const [loadingList, setLoadingList] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Strategy | null>(null)
  const [form, setForm] = useState<StrategyPayload>(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [sideFilter, setSideFilter] = useState<SideFilter>('all')

  const buyCount = useMemo(
    () => items.filter((item) => item.type === 'buy').length,
    [items],
  )
  const sellCount = useMemo(
    () => items.filter((item) => item.type === 'sell').length,
    [items],
  )
  const filteredItems = useMemo(() => {
    if (sideFilter === 'all') return items
    return items.filter((item) => item.type === sideFilter)
  }, [items, sideFilter])

  const refresh = useCallback(async () => {
    if (!typeId) return
    setLoadingList(true)
    setError('')
    try {
      const [type, strategies] = await Promise.all([
        getStrategyType(typeId),
        listStrategies(typeId),
      ])
      setTypeName(type.name)
      setItems(strategies)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load strategies')
    } finally {
      setLoadingList(false)
    }
  }, [typeId])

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

  if (!typeId) {
    return <Navigate to="/app/strategy-types" replace />
  }

  function openCreate() {
    const side = sideFilter === 'sell' ? 'sell' : 'buy'
    setEditing(null)
    setForm({ ...EMPTY_FORM, type: side })
    setOpen(true)
  }

  function openEdit(strategy: Strategy) {
    setEditing(strategy)
    setForm(toForm(strategy))
    setOpen(true)
  }

  function setField(key: keyof StrategyPayload, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function onToggleActive(item: Strategy, next: boolean) {
    if (togglingId !== null) return

    setError('')
    setTogglingId(item.id)
    const previous = items

    setItems((prev) =>
      prev.map((row) => {
        if (row.id === item.id) return { ...row, is_active: next }
        if (next && row.type === item.type) return { ...row, is_active: false }
        return row
      }),
    )

    try {
      const updated = await updateStrategy(item.id, { is_active: next })
      setItems((prev) =>
        prev.map((row) => {
          if (row.id === updated.id) {
            return { ...row, ...updated }
          }
          if (
            updated.is_active &&
            row.type === updated.type &&
            row.id !== updated.id
          ) {
            return { ...row, is_active: false }
          }
          return row
        }),
      )
    } catch (err) {
      setItems(previous)
      setError(err instanceof Error ? err.message : 'Failed to update status')
    } finally {
      setTogglingId(null)
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')

    const volumeFloatFields = [
      ['Volume', form.volume],
      ['Volume base', form.volume_base],
      ['Volume increment', form.volume_increment],
    ] as const

    for (const [label, value] of volumeFloatFields) {
      const number = Number(value)
      if (value === '' || Number.isNaN(number) || number <= 0) {
        setError(`${label} must be greater than 0`)
        return
      }
    }

    const threshold = Number(form.volume_threshold)
    if (
      form.volume_threshold === '' ||
      Number.isNaN(threshold) ||
      !Number.isInteger(threshold) ||
      threshold <= 0
    ) {
      setError('Volume threshold must be an integer greater than 0')
      return
    }

    setSubmitting(true)
    try {
      if (editing) {
        await updateStrategy(editing.id, form)
      } else {
        await createStrategy(typeId, form)
      }
      setOpen(false)
      setEditing(null)
      setForm(EMPTY_FORM)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save strategy')
    } finally {
      setSubmitting(false)
    }
  }

  async function onDelete(id: string) {
    setError('')
    setDeletingId(id)
    try {
      await deleteStrategy(id)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete strategy')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <AppShell title={typeName ? `${typeName} strategies` : 'Strategies'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link to="/app/strategy-types" aria-label="Back to strategy types">
              <ArrowLeftIcon />
            </Link>
          </Button>
          <p className="text-sm text-muted-foreground">
            {loadingList
              ? 'Loading…'
              : items.length === 0
                ? 'No strategies yet'
                : `${filteredItems.length} shown · ${items.length} total`}
          </p>
        </div>
        <Button onClick={openCreate}>
          <PlusIcon />
          New
        </Button>
      </div>

      <Tabs
        value={sideFilter}
        onValueChange={(value) => setSideFilter(value as SideFilter)}
      >
        <TabsList>
          <TabsTrigger value="all">All ({items.length})</TabsTrigger>
          <TabsTrigger value="buy">Buy ({buyCount})</TabsTrigger>
          <TabsTrigger value="sell">Sell ({sellCount})</TabsTrigger>
        </TabsList>
      </Tabs>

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
              <TableHead>Symbol</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Magic</TableHead>
              <TableHead>Volume</TableHead>
              <TableHead>TP</TableHead>
              <TableHead>Avg gap</TableHead>
              <TableHead>Active</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredItems.length === 0 && !loadingList ? (
              <TableRow>
                <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                  {items.length === 0
                    ? 'No strategies yet. Click New to add one.'
                    : `No ${sideFilter} strategies in this list.`}
                </TableCell>
              </TableRow>
            ) : (
              filteredItems.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell>{item.symbol}</TableCell>
                  <TableCell>
                    <Badge
                      variant={item.type === 'sell' ? 'destructive' : 'secondary'}
                      className={
                        item.type === 'buy'
                          ? 'bg-teal-700 text-teal-50 hover:bg-teal-700'
                          : undefined
                      }
                    >
                      {item.type === 'sell' ? 'Sell' : 'Buy'}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{item.magic_number}</TableCell>
                  <TableCell>{item.volume}</TableCell>
                  <TableCell>{item.take_profit}</TableCell>
                  <TableCell>{item.average_gain}</TableCell>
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
                    <div className="inline-flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => openEdit(item)}
                        aria-label={`Edit ${item.name}`}
                      >
                        <PencilIcon />
                      </Button>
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
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          <form onSubmit={onSubmit} className="flex h-full flex-col">
            <SheetHeader>
              <SheetTitle>{editing ? 'Edit strategy' : 'New strategy'}</SheetTitle>
            </SheetHeader>

            <div className="grid flex-1 gap-4 px-4 py-2">
              {error ? (
                <Alert variant="destructive">
                  <AlertCircleIcon />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}
              <div className="grid gap-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  placeholder="Name"
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="symbol">Symbol</Label>
                <Input
                  id="symbol"
                  placeholder="EURUSD"
                  value={form.symbol}
                  onChange={(e) => setField('symbol', e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label>Type</Label>
                <Select
                  value={form.type}
                  onValueChange={(value) =>
                    setForm((prev) => ({
                      ...prev,
                      type: value === 'sell' ? 'sell' : 'buy',
                    }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="buy">Buy</SelectItem>
                    <SelectItem value="sell">Sell</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                <Label htmlFor="is_active">Active</Label>
                <Switch
                  id="is_active"
                  checked={Boolean(form.is_active)}
                  onCheckedChange={(checked) =>
                    setForm((prev) => ({ ...prev, is_active: checked }))
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="volume">Volume</Label>
                  <Input
                    id="volume"
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="0.01"
                    value={form.volume}
                    onChange={(e) => setField('volume', e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="volume_base">Volume base</Label>
                  <Input
                    id="volume_base"
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="0.01"
                    value={form.volume_base}
                    onChange={(e) => setField('volume_base', e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="volume_increment">Volume increment</Label>
                  <Input
                    id="volume_increment"
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="0.01"
                    value={form.volume_increment}
                    onChange={(e) => setField('volume_increment', e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="volume_threshold">Volume threshold</Label>
                  <Input
                    id="volume_threshold"
                    type="number"
                    step="1"
                    min="1"
                    placeholder="1"
                    value={form.volume_threshold}
                    onChange={(e) => setField('volume_threshold', e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="take_profit">Take profit</Label>
                  <Input
                    id="take_profit"
                    type="number"
                    step="any"
                    placeholder="0.00001"
                    value={form.take_profit}
                    onChange={(e) => setField('take_profit', e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="average_gain">Average gap</Label>
                  <Input
                    id="average_gain"
                    type="number"
                    step="any"
                    placeholder="0.00002"
                    value={form.average_gain}
                    onChange={(e) => setField('average_gain', e.target.value)}
                  />
                </div>
              </div>
            </div>

            <SheetFooter>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : editing ? 'Save changes' : 'Create'}
              </Button>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </AppShell>
  )
}
