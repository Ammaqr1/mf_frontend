import { Link, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import {
  BarChart3,
  FileText,
  Home,
  LogOut,
  Cpu,
  MessageSquareText,
  ShieldCheck,
  Tags,
  Users,
  type LucideIcon,
} from 'lucide-react'
import logo from '@/assets/logo.png'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useAuth } from '@/context/AuthContext'

type NavItem = { label: string; to: string; icon: LucideIcon; end?: boolean }

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Overview',
    items: [{ label: 'Home', to: '/app', icon: Home, end: true }],
  },
  {
    label: 'Manage',
    items: [
      { label: 'Main board', to: '/app/users', icon: Users },
      { label: 'Documents', to: '/app/documents', icon: FileText },
      { label: 'Labels', to: '/app/labels', icon: Tags },
    ],
  },
]

type AppShellProps = {
  children: ReactNode
  title?: string
  actions?: ReactNode
}

export function AppShell({ children, title, actions }: AppShellProps) {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()

  const groups = user?.is_admin
    ? [
        ...NAV_GROUPS,
        {
          label: 'Admin',
          items: [
            { label: 'Admin', to: '/app/admin', icon: ShieldCheck, end: true },
            { label: 'Upload activity', to: '/app/admin/uploads', icon: BarChart3 },
            { label: 'Prompts', to: '/app/prompts', icon: MessageSquareText },
            { label: 'AI model', to: '/app/ai-model', icon: Cpu },
          ],
        },
      ]
    : NAV_GROUPS

  const isActive = (item: NavItem) =>
    item.end ? pathname === item.to : pathname.startsWith(item.to)

  return (
    <TooltipProvider>
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" asChild tooltip="Finsights">
                <Link to="/app">
                  <img
                    src={logo}
                    alt="Square League"
                    className="size-8 object-contain"
                  />
                  <span className="font-[family-name:var(--font-display)] text-lg font-extrabold tracking-tight">
                    Finsights
                  </span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
          {groups.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive(item)}
                        tooltip={item.label}
                      >
                        <Link to={item.to}>
                          <item.icon />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>

        <SidebarFooter>
          <SidebarMenu>
            {user ? (
              <SidebarMenuItem>
                <div className="truncate px-2 py-1 text-sm text-muted-foreground group-data-[collapsible=icon]:hidden">
                  {user.name}
                </div>
              </SidebarMenuItem>
            ) : null}
            <SidebarMenuItem>
              <SidebarMenuButton onClick={logout} tooltip="Sign out">
                <LogOut />
                <span>Sign out</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset>
        <header className="flex h-14 items-center gap-2 border-b px-4">
          <SidebarTrigger />
          <div className="ml-auto flex items-center gap-2">{actions}</div>
        </header>
        <section className="mx-auto w-full max-w-5xl space-y-6 px-6 py-10">
          {title ? (
            <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight">
              {title}
            </h1>
          ) : null}
          {children}
        </section>
      </SidebarInset>
    </SidebarProvider>
    </TooltipProvider>
  )
}
