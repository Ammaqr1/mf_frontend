import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Pagination } from '@/components/Pagination'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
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
import { useAuth } from '@/context/AuthContext'
import { getUploadDetail, listUploadStats, type UploadDetail, type UploadStats } from '@/api/admin'
import type { Page } from '@/components/Pagination'

const fmt = (s: string | null) =>
  s
    ? new Date(s).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : 'Never'

// a zero is shown dimmed so the active users stand out
const Count = ({ n }: { n: number }) => (
  <span className={n === 0 ? 'text-muted-foreground' : 'font-medium'}>{n}</span>
)

type Period = 'day' | 'week' | 'month'
const PERIODS: { key: Period; label: string; hint: string }[] = [
  { key: 'day', label: 'Days', hint: 'Last 14 days' },
  { key: 'week', label: 'Weeks', hint: 'Last 8 weeks (week starting Monday)' },
  { key: 'month', label: 'Months', hint: 'Last 6 months' },
]

const fmtSize = (b: number) =>
  b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
    </div>
  )
}

// Summary of one user's uploads, opened by clicking a row.
function UserDetailDialog({ account, onClose }: { account: UploadStats | null; onClose: () => void }) {
  const [detail, setDetail] = useState<UploadDetail | null>(null)
  const [err, setErr] = useState('')
  const [period, setPeriod] = useState<Period>('day')

  useEffect(() => {
    if (!account) return
    let stale = false
    setDetail(null)
    setErr('')
    setPeriod('day')
    getUploadDetail(account.id)
      .then((d) => !stale && setDetail(d))
      .catch((e) => !stale && setErr(e.message))
    return () => {
      stale = true
    }
  }, [account])

  const buckets = detail ? (period === 'day' ? detail.by_day : period === 'week' ? detail.by_week : detail.by_month) : []
  const max = Math.max(1, ...buckets.map((b) => b.count))
  const hint = PERIODS.find((p) => p.key === period)!.hint

  return (
    <Dialog open={!!account} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{account?.name}</DialogTitle>
          <DialogDescription>{account?.email}</DialogDescription>
        </DialogHeader>
        {err ? <p className="text-sm text-destructive">{err}</p> : null}
        {!detail && !err ? <Skeleton className="h-48" /> : null}
        {detail && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Documents" value={detail.total} />
              <Stat label="Total size" value={fmtSize(detail.total_bytes)} />
              <Stat label="Processed" value={detail.by_status.processed ?? 0} />
              <Stat label="Failed" value={detail.by_status.failed ?? 0} />
            </div>
            {Object.keys(detail.by_status).length > 0 && (
              <div className="flex flex-wrap gap-2 text-xs">
                {Object.entries(detail.by_status).map(([s, n]) => (
                  <Badge key={s} variant={s === 'failed' ? 'destructive' : 'secondary'}>
                    {s}: {n}
                  </Badge>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-sm font-medium">Uploads · <span className="font-normal text-muted-foreground">{hint}</span></div>
                <div className="flex gap-1">
                  {PERIODS.map((p) => (
                    <Button key={p.key} size="sm" variant={period === p.key ? 'default' : 'outline'} onClick={() => setPeriod(p.key)}>
                      {p.label}
                    </Button>
                  ))}
                </div>
              </div>
              <div className="flex h-28 items-end gap-1">
                {buckets.map((b) => (
                  <div key={b.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${b.label}: ${b.count}`}>
                    <span className="text-[10px] text-muted-foreground">{b.count || ''}</span>
                    <div
                      className="w-full rounded-t bg-primary/80"
                      style={{ height: `${(b.count / max) * 100}%`, minHeight: b.count ? 4 : 1, opacity: b.count ? 1 : 0.25 }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex gap-1">
                {buckets.map((b) => (
                  <span key={b.label} className="flex-1 truncate text-center text-[10px] text-muted-foreground">
                    {b.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-sm font-medium">Recent documents</div>
              {detail.recent.length === 0 ? (
                <p className="text-sm text-muted-foreground">No uploads yet.</p>
              ) : (
                <div className="rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>File</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Size</TableHead>
                        <TableHead>Uploaded</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detail.recent.map((d) => (
                        <TableRow key={d.id}>
                          <TableCell className="max-w-48 truncate" title={d.filename ?? ''}>{d.filename ?? d.id}</TableCell>
                          <TableCell title={d.error_message ?? ''}>{d.status}</TableCell>
                          <TableCell>{d.size_bytes ? fmtSize(d.size_bytes) : '—'}</TableCell>
                          <TableCell>{fmt(d.created_at)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function UploadActivityPage() {
  const { user, isLoading } = useAuth()
  const [data, setData] = useState<Page<UploadStats> | null>(null)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<UploadStats | null>(null)
  const isAdmin = !!user?.is_admin

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => {
    if (!isAdmin) return
    let stale = false
    setData(null)
    listUploadStats(page, 10, query)
      .then((d) => !stale && setData(d))
      .catch((e) => !stale && setError(e.message))
    return () => {
      stale = true
    }
  }, [isAdmin, page, query])

  if (isLoading) return null
  if (!isAdmin) return <Navigate to="/app" replace />

  return (
    <AppShell title="Upload activity">
      <UserDetailDialog account={selected} onClose={() => setSelected(null)} />
      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-2 size-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or email"
          className="pl-8"
          aria-label="Search users"
          name="users-search"
          autoComplete="off"
          data-lpignore="true"
          data-1p-ignore
        />
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead className="text-right">Today</TableHead>
              <TableHead className="text-right">Last 7 days</TableHead>
              <TableHead className="text-right">Last 30 days</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Last upload</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!data && !error
              ? Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 6 }).map((_, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : null}

            {data?.items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  {query ? `No users match “${query}”.` : 'No users yet.'}
                </TableCell>
              </TableRow>
            ) : null}

            {data?.items.map((u) => (
              <TableRow key={u.id} className="cursor-pointer" onClick={() => setSelected(u)}>
                <TableCell>
                  <div className="flex items-center gap-2 font-medium">
                    {u.name}
                    {u.is_admin && <Badge variant="secondary">Admin</Badge>}
                    {u.is_banned && <Badge variant="destructive">Banned</Badge>}
                  </div>
                  <div className="text-xs text-muted-foreground">{u.email}</div>
                </TableCell>
                <TableCell className="text-right"><Count n={u.today} /></TableCell>
                <TableCell className="text-right"><Count n={u.last_7_days} /></TableCell>
                <TableCell className="text-right"><Count n={u.last_30_days} /></TableCell>
                <TableCell className="text-right"><Count n={u.total} /></TableCell>
                <TableCell className="text-muted-foreground">{fmt(u.last_upload_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {data ? (
        <Pagination page={data.page} totalPages={data.total_pages} total={data.total} onPageChange={setPage} />
      ) : null}
    </AppShell>
  )
}
