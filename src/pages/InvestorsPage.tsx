import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import { inr } from '@/components/charts'
import { Pagination, type Page } from '@/components/Pagination'
import { Badge } from '@/components/ui/badge'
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

export function InvestorsPage() {
  const navigate = useNavigate()
  const [data, setData] = useState<Page<InvestorSummary> | null>(null)
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')

  useEffect(() => {
    let stale = false
    setData(null)
    listInvestors(page)
      .then((d) => !stale && setData(d))
      .catch((e) => !stale && setError(e.message))
    return () => {
      stale = true
    }
  }, [page])

  const items = data?.items ?? null
  const loading = !data && !error

  return (
    <AppShell title="Users">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>PAN</TableHead>
              <TableHead>Email</TableHead>
              <TableHead className="text-right">Schemes</TableHead>
              <TableHead className="text-right">Invested</TableHead>
              <TableHead className="text-right">Market value</TableHead>
              <TableHead className="text-right">Returns</TableHead>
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
                  No users yet. Upload and process a statement on the Documents page to
                  create investor profiles.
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
                  <TableCell>{u.pan ?? '—'}</TableCell>
                  <TableCell>{u.email ?? '—'}</TableCell>
                  <TableCell className="text-right">{u.holdings_count}</TableCell>
                  <TableCell className="text-right">{inr(u.total_cost)}</TableCell>
                  <TableCell className="text-right font-medium">{inr(u.market_value)}</TableCell>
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
