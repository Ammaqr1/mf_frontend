import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircleIcon, CheckCircle2Icon, MailIcon } from 'lucide-react'
import { resendVerificationEmail, verifyEmail } from '@/api/auth'
import { AuthLayout } from '@/components/AuthLayout'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'

export function VerifyEmailPage() {
  const { user, isLoading, refreshUser, logout } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token')
  const hasSession = !isLoading && Boolean(user)

  const [status, setStatus] = useState<'idle' | 'verifying' | 'success' | 'error'>(
    token ? 'verifying' : 'idle',
  )
  const [message, setMessage] = useState('')
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)

  useEffect(() => {
    if (!token || isLoading) return

    let cancelled = false
    setStatus('verifying')
    setMessage('')

    verifyEmail(token)
      .then(async () => {
        if (cancelled) return
        if (hasSession) {
          await refreshUser()
        }
        setStatus('success')
        setMessage(
          hasSession
            ? 'Your email has been verified. Redirecting…'
            : 'Your email has been verified. You can sign in now.',
        )
        if (hasSession) {
          window.setTimeout(() => navigate('/app', { replace: true }), 1500)
        }
      })
      .catch((err) => {
        if (cancelled) return
        setStatus('error')
        setMessage(
          err instanceof Error ? err.message : 'Verification failed. Try again.',
        )
      })

    return () => {
      cancelled = true
    }
  }, [token, navigate, refreshUser, isLoading, hasSession])

  if (!isLoading && !user && !token) {
    return <Navigate to="/login" replace />
  }

  if (!isLoading && user?.email_verified && !token) {
    return <Navigate to="/app" replace />
  }

  async function onResend() {
    setResending(true)
    setResent(false)
    setMessage('')
    try {
      await resendVerificationEmail()
      setResent(true)
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : 'Could not resend verification email',
      )
      setStatus('error')
    } finally {
      setResending(false)
    }
  }

  if (token) {
    return (
      <AuthLayout
        title="Email verification"
        subtitle="Confirming your email address."
        footer={
          <Link to="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
            Back to sign in
          </Link>
        }
      >
        <div className="grid gap-4">
          {status === 'verifying' ? (
            <p className="text-sm text-muted-foreground">Verifying your email…</p>
          ) : null}

          {status === 'success' ? (
            <>
              <Alert>
                <CheckCircle2Icon />
                <AlertDescription>{message}</AlertDescription>
              </Alert>
              {!hasSession ? (
                <Button asChild className="w-full">
                  <Link to="/login">Continue to sign in</Link>
                </Button>
              ) : null}
            </>
          ) : null}

          {status === 'error' ? (
            <>
              <Alert variant="destructive">
                <AlertCircleIcon />
                <AlertDescription>{message}</AlertDescription>
              </Alert>
              {user ? (
                <Button type="button" className="w-full" onClick={() => void onResend()} disabled={resending}>
                  {resending ? 'Sending…' : 'Resend verification email'}
                </Button>
              ) : (
                <Button asChild className="w-full">
                  <Link to="/login">Sign in to resend</Link>
                </Button>
              )}
            </>
          ) : null}
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Check your inbox"
      subtitle={`We sent a verification link to ${user?.email ?? 'your email'}.`}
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
          <MailIcon className="mt-0.5 size-5 shrink-0 text-primary" />
          <p className="text-sm leading-relaxed text-muted-foreground">
            Open the email from Finsights and click the verification button. The link
            expires in 24 hours.
          </p>
        </div>

        {message ? (
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        ) : null}

        {resent ? (
          <Alert>
            <CheckCircle2Icon />
            <AlertDescription>Verification email sent. Check your inbox.</AlertDescription>
          </Alert>
        ) : null}

        <Button type="button" className="w-full" onClick={() => void onResend()} disabled={resending}>
          {resending ? 'Sending…' : 'Resend verification email'}
        </Button>
      </div>
    </AuthLayout>
  )
}
