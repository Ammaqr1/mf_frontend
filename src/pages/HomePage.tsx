import { Navigate } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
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

    </AppShell>
  )
}
