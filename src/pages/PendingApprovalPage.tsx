import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { ClockIcon } from 'lucide-react'
import { AuthLayout } from '@/components/AuthLayout'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'

export function PendingApprovalPage() {
  const { user, isLoading, refreshUser, logout } = useAuth()
  const [checking, setChecking] = useState(false)

  if (isLoading) return null
  if (!user) return <Navigate to="/login" replace />
  if (!user.access_pending) return <Navigate to="/app" replace />

  async function check() {
    setChecking(true)
    try {
      await refreshUser()
    } finally {
      setChecking(false)
    }
  }

  return (
    <AuthLayout
      title="Waiting for approval"
      subtitle={`You're signed in as ${user.email}.`}
      footer={
        <>
          Wrong account?{' '}
          <button
            type="button"
            onClick={logout}
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            Sign out
          </button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="flex items-start gap-3 rounded-lg border border-border/80 bg-muted/30 p-4">
          <ClockIcon className="mt-0.5 size-5 shrink-0 text-primary" />
          <p className="text-sm leading-relaxed text-muted-foreground">
            Your account has been created, but an admin needs to let you in before you
            can use Finsights. Check back once they've approved you.
          </p>
        </div>
        <Button type="button" className="w-full" onClick={() => void check()} disabled={checking}>
          {checking ? 'Checking…' : 'Check again'}
        </Button>
      </div>
    </AuthLayout>
  )
}
