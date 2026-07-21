import { Navigate } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useAuth } from '@/context/AuthContext'

export function PortfolioPage() {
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
    <AppShell title="Portfolio">
      <Card>
        <CardHeader>
          <CardTitle>Portfolios coming soon</CardTitle>
          <CardDescription>
            This is where you will browse and follow other traders&apos; portfolios.
          </CardDescription>
        </CardHeader>
      </Card>
    </AppShell>
  )
}
