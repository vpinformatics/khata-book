'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  Users,
  BookOpen,
  FileText,
  Receipt,
  Calendar,
  BarChart3,
  Building2,
  ScrollText,
  Wrench,
} from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { getCurrentFinancialYear } from '@/lib/utils/financial-year'

const navItems = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { label: 'Parties', href: '/parties', icon: Users },
  { label: 'Day Book', href: '/vouchers', icon: BookOpen },
  { label: 'Jobs', href: '/jobs', icon: Wrench },
  { label: 'Bills', href: '/bills', icon: FileText },
  { label: 'Invoices', href: '/invoices', icon: Receipt },
  { label: 'Installments', href: '/installments', icon: Calendar },
  { label: 'Reports', href: '/reports', icon: BarChart3 },
  { label: 'Firms', href: '/firms', icon: Building2 },
  { label: 'Logs', href: '/admin/logs', icon: ScrollText },
]

export function AppSidebar() {
  const pathname = usePathname()
  const fy = getCurrentFinancialYear()

  return (
    <Sidebar>
      <SidebarHeader className="border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground text-sm font-bold">
            K
          </div>
          <div>
            <p className="text-sm font-semibold leading-none">Khata Book</p>
            <p className="text-xs text-muted-foreground mt-0.5">Multi-Firm Ledger</p>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarMenu>
            {navItems.map((item) => {
              const isActive =
                item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
              return (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    isActive={isActive}
                    render={<Link href={item.href} />}
                  >
                    <item.icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )
            })}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t px-4 py-3">
        <p className="text-xs text-muted-foreground">FY {fy}</p>
      </SidebarFooter>
    </Sidebar>
  )
}
