import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Users } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { inr } from '@/components/charts'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { listInvestors, type InvestorSummary } from '@/api/investors'

export function InvestorsPage() {
  const [items, setItems] = useState<InvestorSummary[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    listInvestors()
      .then(setItems)
      .catch((e) => setError(e.message))
  }, [])

  return (
    <AppShell title="Users">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {!items && !error ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      ) : null}

      {items?.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No users yet</CardTitle>
            <CardDescription>
              Upload and process a statement on the Documents page to create investor profiles.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        {items?.map((u) => {
          const gain = u.market_value - u.total_cost
          const pct = u.total_cost ? (gain / u.total_cost) * 100 : 0
          return (
            <Link key={u.id} to={`/app/users/${u.id}`} className="block">
              <Card className="h-full transition hover:ring-2 hover:ring-primary/40">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="size-4" />
                    {u.name ?? 'Unnamed'}
                  </CardTitle>
                  <CardDescription>
                    {u.pan ?? 'No PAN'} · {u.email ?? 'No email'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-2xl font-semibold">{inr(u.market_value)}</p>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <span>{u.holdings_count} schemes</span>
                    <span>· Invested {inr(u.total_cost)}</span>
                    <Badge variant={gain >= 0 ? 'default' : 'destructive'}>
                      {gain >= 0 ? '+' : ''}
                      {pct.toFixed(1)}%
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>
    </AppShell>
  )
}
