import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Info, Plus, Search } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import { inr } from '@/components/charts'
import { Pagination, type Page } from '@/components/Pagination'
import { Button } from '@/components/ui/button'
import { AssignLabelsDialog, LabelDots } from '@/components/LabelUi'
import { IncomingInvites } from '@/components/ShareUi'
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
import { getAddedBy, listInvestors, type AddedBy, type InvestorSummary } from '@/api/investors'
import { useAuth } from '@/context/AuthContext'
import { listLabels, type Label } from '@/api/labels'

function AddedByInfo({ id }: { id: string }) {
  const [open, setOpen] = useState(false)
  const [info, setInfo] = useState<AddedBy | null>(null)
  const [err, setErr] = useState('')
  const btn = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number }>({ left: 0 })
  const load = () => {
    // fixed position so the table's scroll area can't clip the card; flip up near the bottom
    const r = btn.current?.getBoundingClientRect()
    if (r) {
      const left = Math.min(r.right, window.innerWidth - 300)
      setPos(
        r.top > window.innerHeight / 2
          ? { left, bottom: window.innerHeight - r.bottom }
          : { left, top: r.top },
      )
    }
    setOpen(true)
    if (!info) getAddedBy(id).then(setInfo).catch((e) => setErr(e.message))
  }
  const who = (a: { name: string; email: string } | null) =>
    a ? (
      <span className="block break-all">
        <span className="block font-medium">{a.name}</span>
        <span className="block text-muted-foreground">{a.email}</span>
      </span>
    ) : (
      '—'
    )
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={load}
      onMouseLeave={() => setOpen(false)}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={btn}
        type="button"
        aria-label="Who added this investor"
        className="rounded-full text-muted-foreground hover:text-primary"
        onClick={load}
      >
        <Info className="size-4" />
      </button>
      {open && createPortal(
        <div
          style={{ position: 'fixed', ...pos }}
          className="z-[100] w-72 max-h-[70vh] overflow-auto rounded-lg border bg-popover p-3 text-xs text-popover-foreground shadow-lg"
          onMouseEnter={() => setOpen(true)}
          onMouseLeave={() => setOpen(false)}
        >
          {err ? (
            <p className="text-destructive">{err}</p>
          ) : !info ? (
            <p className="text-muted-foreground">Loading…</p>
          ) : (
            <div className="space-y-2">
              <div><p className="text-muted-foreground">Added by</p>{who(info.added_by)}</div>
              {info.last_upload_by && info.last_upload_by.id !== info.added_by?.id && (
                <div><p className="text-muted-foreground">Last statement by</p>{who(info.last_upload_by)}</div>
              )}
              <div>
                <p className="mb-1 text-muted-foreground">Labels</p>
                {info.labels_by_account.length === 0 ? (
                  <p>None</p>
                ) : (
                  info.labels_by_account.map((a) => (
                    <div key={a.id} className="mb-1">
                      <p className="font-medium">{a.name}</p>
                      <div className="flex flex-wrap gap-1">
                        {a.labels.map((l) => (
                          <span key={l.id} className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5">
                            <i className="size-2 rounded-full" style={{ background: l.color }} />
                            {l.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>,
        document.body,
      )}
    </span>
  )
}

export function InvestorsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState<Page<InvestorSummary> | null>(null)
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [labels, setLabels] = useState<Label[]>([])
  const [labelFilter, setLabelFilter] = useState('')
  const [assigning, setAssigning] = useState<InvestorSummary | null>(null)

  const loadLabels = () =>
    listLabels()
      .then((l) => {
        setLabels(l)
        // a deleted label can't stay as the active filter
        setLabelFilter((f) => (f && !l.some((x) => x.id === f) ? '' : f))
      })
      .catch(() => {})
  useEffect(() => {
    void loadLabels()
  }, [])

  // debounce typing; a new query restarts from page 1
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => {
    let stale = false
    setData(null)
    listInvestors(page, 10, query, labelFilter)
      .then((d) => !stale && setData(d))
      .catch((e) => !stale && setError(e.message))
    return () => {
      stale = true
    }
  }, [page, query, labelFilter])

  const items = data?.items ?? null
  const loading = !data && !error

  return (
    <AppShell title="Main board">
      <IncomingInvites onAccepted={() => window.location.reload()} />
      <AssignLabelsDialog
        investor={assigning}
        labels={labels}
        onClose={() => setAssigning(null)}
        onSaved={(id, saved) =>
          setData((d) =>
            d ? { ...d, items: d.items.map((i) => (i.id === id ? { ...i, labels: saved } : i)) } : d,
          )
        }
      />
      <div className="flex flex-wrap items-center gap-3">
      <div className="relative w-full max-w-sm">
        <Search className="absolute left-2.5 top-2 size-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, PAN or email"
          className="pl-8"
          aria-label="Search main board"
          name="mainboard-search"
          autoComplete="off"
          data-lpignore="true"
          data-1p-ignore
        />
      </div>
      {labels.length > 0 && (
        <select
          value={labelFilter}
          onChange={(e) => {
            setLabelFilter(e.target.value)
            setPage(1)
          }}
          aria-label="Filter by label"
          className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
        >
          <option value="">All labels</option>
          {labels.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      )}
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Labels</TableHead>
              <TableHead>PAN</TableHead>
              <TableHead>Email</TableHead>
              <TableHead className="text-right">Invested</TableHead>
              <TableHead className="text-right">Market value</TableHead>
              <TableHead>NAV date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 7 }).map((_, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : null}

            {items?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  {query
                    ? `No results for “${query}”.`
                    : 'Nothing here yet. Upload and process a statement on the Documents page to create investor profiles.'}
                </TableCell>
              </TableRow>
            ) : null}

            {items?.map((u) => {
              return (
                <TableRow
                  key={u.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/app/users/${u.id}`)}
                >
                  <TableCell className="font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      {u.name ?? 'Unnamed'}
                      {user?.is_admin ? <AddedByInfo id={u.id} /> : null}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex w-24 items-center gap-1">
                      <LabelDots labels={u.labels} />
                      <Button
                        size="icon"
                        variant="ghost"
                        className="ml-auto size-6 shrink-0"
                        aria-label="Edit labels"
                        title="Edit labels"
                        onClick={(e) => {
                          e.stopPropagation()
                          setAssigning(u)
                        }}
                      >
                        <Plus className="size-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell>{u.pan ?? '—'}</TableCell>
                  <TableCell>{u.email ?? '—'}</TableCell>
                  <TableCell className="text-right">{inr(u.total_cost)}</TableCell>
                  <TableCell className="text-right font-medium">{inr(u.market_value)}</TableCell>
                  <TableCell>
                    {u.nav_date
                      ? new Date(u.nav_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                      : '—'}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
      {data ? (
        <Pagination
          page={data.page}
          totalPages={data.total_pages}
          total={data.total}
          onPageChange={setPage}
        />
      ) : null}
    </AppShell>
  )
}
