import { useEffect, useState } from 'react'
import { Plus, Search, Tags } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import { inr } from '@/components/charts'
import { Pagination, type Page } from '@/components/Pagination'
import { Button } from '@/components/ui/button'
import { AssignLabelsDialog, LabelChip, ManageLabelsDialog } from '@/components/LabelUi'
import { Badge } from '@/components/ui/badge'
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
import { listInvestors, type InvestorSummary } from '@/api/investors'
import { listLabels, type Label } from '@/api/labels'

export function InvestorsPage() {
  const navigate = useNavigate()
  const [data, setData] = useState<Page<InvestorSummary> | null>(null)
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [labels, setLabels] = useState<Label[]>([])
  const [labelFilter, setLabelFilter] = useState('')
  const [manageOpen, setManageOpen] = useState(false)
  const [refetch, setRefetch] = useState(0) // bump to reload the list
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
  }, [page, query, labelFilter, refetch])

  const items = data?.items ?? null
  const loading = !data && !error

  return (
    <AppShell
      title="Main board"
      actions={
        <Button size="sm" variant="outline" onClick={() => setManageOpen(true)}>
          <Tags className="size-4" /> Labels
        </Button>
      }
    >
      <ManageLabelsDialog
        open={manageOpen}
        labels={labels}
        onClose={() => setManageOpen(false)}
        onChanged={() => {
          void loadLabels()
          setRefetch((n) => n + 1)
        }}
      />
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
              <TableHead className="text-right">Returns</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : null}

            {items?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                  {query
                    ? `No results for “${query}”.`
                    : 'Nothing here yet. Upload and process a statement on the Documents page to create investor profiles.'}
                </TableCell>
              </TableRow>
            ) : null}

            {items?.map((u) => {
              const gain = u.market_value - u.total_cost
              const pct = u.total_cost ? (gain / u.total_cost) * 100 : 0
              return (
                <TableRow
                  key={u.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/app/users/${u.id}`)}
                >
                  <TableCell className="font-medium">{u.name ?? 'Unnamed'}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1">
                      {u.labels.map((l) => (
                        <LabelChip key={l.id} label={l} />
                      ))}
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-6"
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
                  <TableCell className="text-right">
                    <Badge variant={gain >= 0 ? 'default' : 'destructive'}>
                      {gain >= 0 ? '+' : ''}
                      {pct.toFixed(1)}%
                    </Badge>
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
