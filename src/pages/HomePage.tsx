import { Link, Navigate } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useAuth } from '@/context/AuthContext'

export function HomePage() {
  const { user, isLoading } = useAuth()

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

  return (
    <AppShell>
      <div className="space-y-2">
        <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
          Your desk
        </p>
        <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight">
          Welcome, {user.name}
        </h1>
        <p className="text-muted-foreground">{user.email}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link to="/app/portfolio" className="block transition-opacity hover:opacity-90">
          <Card className="h-full">
            <CardHeader>
              <CardTitle>Portfolio</CardTitle>
              <CardDescription>
                Browse trader portfolios and how others structure their books.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link to="/app/activity" className="block transition-opacity hover:opacity-90">
          <Card className="h-full">
            <CardHeader>
              <CardTitle>Activity</CardTitle>
              <CardDescription>
                View cycles and the buy/sell orders taken in each one.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link
          to="/app/strategy-types"
          className="block transition-opacity hover:opacity-90"
        >
          <Card className="h-full">
            <CardHeader>
              <CardTitle>Strategies</CardTitle>
              <CardDescription>
                Create strategy types you can attach strategies to later.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link to="/app/accounts" className="block transition-opacity hover:opacity-90">
          <Card className="h-full">
            <CardHeader>
              <CardTitle>Accounts</CardTitle>
              <CardDescription>
                Store broker login credentials for your trading accounts.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
      </div>
    </AppShell>
  )
}
