import type { ReactNode } from 'react'
import logo from '@/assets/sql_logo.jpeg'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

type AuthLayoutProps = {
  title: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-[linear-gradient(155deg,#000000_0%,#000000_35%,#6C5E40_100%)] px-10 py-12 text-[#f5f0e4] lg:flex lg:items-stretch animate-in fade-in slide-in-from-left-3 duration-700">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(236,226,200,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(236,226,200,0.06)_1px,transparent_1px)] bg-size-[48px_48px] mask-[linear-gradient(180deg,rgba(0,0,0,0.5),transparent_85%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-1/5 -bottom-1/4 size-[70%] rounded-full bg-[radial-gradient(circle,rgba(108,94,64,0.55),transparent_65%)]"
        />

        <div className="relative z-10 flex h-full w-full max-w-lg flex-col justify-between gap-16">
          <div className="flex items-center gap-3">
            <img
              src={logo}
              alt="Square League"
              className="size-11 rounded-xl bg-white object-cover ring-1 ring-[rgba(108,94,64,0.8)]"
            />
            <div className="leading-tight">
              <p className="font-[family-name:var(--font-display)] text-xl font-extrabold tracking-tight">
                Finsights
              </p>
              <p className="text-xs font-medium tracking-[0.18em] text-[#b8a67a] uppercase">
                by Square League
              </p>
            </div>
          </div>

          <div className="space-y-6">
            <h1 className="font-[family-name:var(--font-display)] text-5xl leading-[1.05] font-extrabold tracking-tight text-balance xl:text-6xl">
              Financial markets{' '}
              <span className="bg-linear-to-r from-[#e6d5a8] to-[#b39d6b] bg-clip-text text-transparent">
                simplified.
              </span>
            </h1>
            <p className="max-w-md text-lg leading-relaxed text-[#f5f0e4]/80">
              Build and manage your trading strategies, explore how other traders
              structure their portfolios, and keep everything in one place.
            </p>
            <ul className="flex flex-wrap gap-2 pt-2 text-sm">
              {['Strategies', 'Portfolios', 'Accounts'].map((t) => (
                <li
                  key={t}
                  className="rounded-full border border-[rgba(236,226,200,0.2)] bg-[rgba(236,226,200,0.06)] px-3.5 py-1.5 text-[#f5f0e4]"
                >
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="flex items-center justify-center bg-background px-6 py-10">
        <div className="w-full max-w-md animate-in fade-in slide-in-from-bottom-3 duration-700">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <img src={logo} alt="Square League" className="size-10 rounded-lg object-cover" />
            <p className="font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-tight text-foreground">
              Finsights
            </p>
          </div>

          <Card className="border-border/80 shadow-none">
            <CardHeader>
              <CardTitle className="font-[family-name:var(--font-display)] text-2xl tracking-tight">
                {title}
              </CardTitle>
              <CardDescription>{subtitle}</CardDescription>
            </CardHeader>
            <CardContent>{children}</CardContent>
            <CardFooter className="justify-center text-sm text-muted-foreground">
              {footer}
            </CardFooter>
          </Card>
        </div>
      </section>
    </div>
  )
}
