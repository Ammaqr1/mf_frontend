import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import logo from '@/assets/sql_logo.jpeg'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'

type AppShellProps = {
  children: ReactNode
  title?: string
}

export function AppShell({ children, title }: AppShellProps) {
  const { user, logout } = useAuth()

  return (
    <main className="min-h-svh bg-background">
      <header className="flex items-center justify-between border-b px-6 py-4">
        <div className="flex items-center gap-6">
          <Link
            to="/app"
            className="flex items-center gap-2.5 font-[family-name:var(--font-display)] text-xl font-extrabold tracking-tight"
          >
            <img src={logo} alt="Square League" className="size-8 rounded-md object-cover" />
            Finsights
          </Link>
          <nav className="hidden items-center gap-4 text-sm sm:flex">
            <Link to="/app/portfolio" className="text-muted-foreground hover:text-foreground">
              Portfolio
            </Link>
            <Link to="/app/users" className="text-muted-foreground hover:text-foreground">
              Users
            </Link>
            <Link to="/app/documents"className="text-muted-foreground hover:text-foreground">
              Documents
            </Link>
            <Link to="/app/activity" className="text-muted-foreground hover:text-foreground">
              Activity
            </Link>
            <Link
              to="/app/strategy-types"
              className="text-muted-foreground hover:text-foreground"
            >
              Strategy types
            </Link>
            <Link to="/app/accounts" className="text-muted-foreground hover:text-foreground">
              Accounts
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-3">
          {user ? (
            <span className="hidden text-sm text-muted-foreground sm:inline">
              {user.name}
            </span>
          ) : null}
          <Button variant="outline" onClick={logout}>
            Sign out
          </Button>
        </div>
      </header>

      <section className="mx-auto max-w-5xl space-y-6 px-6 py-10">
        {title ? (
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight">
            {title}
          </h1>
        ) : null}
        {children}
      </section>
    </main>
  )
}
