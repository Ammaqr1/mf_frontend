import type { ReactNode } from 'react'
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
      <section className="relative hidden overflow-hidden bg-[linear-gradient(155deg,#073532_0%,#0b3d3a_42%,#126059_100%)] px-10 py-12 text-[oklch(0.95_0.02_175)] lg:flex lg:items-end animate-in fade-in slide-in-from-left-3 duration-700">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(232,244,242,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(232,244,242,0.06)_1px,transparent_1px)] bg-size-[48px_48px] mask-[linear-gradient(180deg,rgba(0,0,0,0.5),transparent_85%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-1/5 -bottom-1/4 size-[70%] rounded-full bg-[radial-gradient(circle,rgba(61,214,198,0.22),transparent_65%)]"
        />

        <div className="relative z-10 max-w-md space-y-5">
          <p className="font-[family-name:var(--font-display)] text-5xl font-extrabold tracking-tight">
            FXFolio
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight text-balance">
            Add strategies.
            <span className="mt-1 block text-[oklch(0.78_0.1_175)]">
              Explore portfolios.
            </span>
          </h1>
          <p className="max-w-sm text-base leading-relaxed text-[oklch(0.9_0.02_175)/80]">
            Create and manage your forex strategies, browse how other traders
            structure their portfolios, and keep everything in one place.
          </p>
        </div>
      </section>

      <section className="flex items-center justify-center bg-background px-6 py-10">
        <div className="w-full max-w-md animate-in fade-in slide-in-from-bottom-3 duration-700">
          <p className="mb-6 font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-tight text-foreground lg:hidden">
            FXFolio
          </p>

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
