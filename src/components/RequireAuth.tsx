import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from '@/context/AuthContext'

type RequireAuthProps = {
  children: ReactNode
  requireVerified?: boolean
}

export function RequireAuth({
  children,
  requireVerified = true,
}: RequireAuthProps) {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="grid min-h-svh place-items-center text-muted-foreground">
        Loading…
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  // if (requireVerified && !user.email_verified) {
  //   return <Navigate to="/verify-email" replace />
  // }

  return children
}
