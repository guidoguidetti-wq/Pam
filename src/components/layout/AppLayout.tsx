'use client'

import Link from 'next/link'
import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { CalendarDays, Building2, Users, Tag, FolderOpen, FileText, LogOut, ListChecks, LayoutDashboard, Receipt, CheckSquare, Landmark, KeyRound, ChevronDown, ArrowLeftRight, BarChart3, Tags, Settings } from 'lucide-react'
import { cn } from '@/lib/utils'
import SidebarBackup from '@/components/layout/SidebarBackup'

type NavItem = {
  href: string
  label: string
  icon: React.ElementType
  children?: { href: string; label: string; icon: React.ElementType }[]
}

const nav: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/calendario', label: 'Calendario', icon: CalendarDays },
  { href: '/attivita', label: 'Attività', icon: ListChecks },
  { href: '/anagrafica/committenti', label: 'Committenti', icon: Building2 },
  { href: '/anagrafica/clienti', label: 'Clienti', icon: Users },
  { href: '/anagrafica/listino', label: 'Listino', icon: Tag },
  { href: '/progetti', label: 'Progetti', icon: FolderOpen },
  { href: '/report', label: 'Report', icon: FileText },
  { href: '/fatture-pagamenti', label: 'Fatture e Pagamenti', icon: Receipt },
  { href: '/todo', label: 'Task & Memo', icon: CheckSquare },
  {
    href: '/conti-banca', label: 'Conti Banca', icon: Landmark,
    children: [
      { href: '/conti-banca', label: 'Movimenti', icon: ArrowLeftRight },
      { href: '/conti-banca/reports', label: 'Reports', icon: BarChart3 },
      { href: '/conti-banca/enti', label: 'Enti', icon: Building2 },
      { href: '/conti-banca/categorie', label: 'Categorie', icon: Tags },
    ],
  },
  { href: '/password-manager', label: 'Password Manager', icon: KeyRound },
  { href: '/impostazioni', label: 'Impostazioni', icon: Settings },
]

/** Voce di sottomenu attiva: corrispondenza esatta, o prefisso per le voci diverse dalla radice del gruppo */
function isChildActive(pathname: string, parentHref: string, href: string) {
  if (href === parentHref) return pathname === href
  return pathname === href || pathname.startsWith(href + '/')
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [aperti, setAperti] = useState<Record<string, boolean>>({})

  // Apre automaticamente il sottomenu della sezione corrente
  useEffect(() => {
    const corrente = nav.find(n => n.children && pathname.startsWith(n.href))
    if (corrente) setAperti(prev => ({ ...prev, [corrente.href]: true }))
  }, [pathname])

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar desktop */}
      <aside className="hidden md:flex w-52 flex-col border-r bg-card shrink-0">
        <div className="px-4 py-4 border-b flex items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/api/logo" alt="PAM" className="h-16 w-auto object-contain" />
        </div>

        <nav className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {nav.map(({ href, label, icon: Icon, children: sub }) => sub ? (
            <div key={href}>
              <button
                type="button"
                onClick={() => setAperti(prev => ({ ...prev, [href]: !prev[href] }))}
                className={cn(
                  'flex w-full items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                  pathname.startsWith(href)
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1 text-left">{label}</span>
                <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', aperti[href] && 'rotate-180')} />
              </button>
              {aperti[href] && (
                <div className="ml-4 mt-0.5 space-y-0.5 border-l pl-2">
                  {sub.map(({ href: subHref, label: subLabel, icon: SubIcon }) => (
                    <Link
                      key={subHref}
                      href={subHref}
                      className={cn(
                        'flex items-center gap-2 px-2.5 py-1.5 rounded-md text-sm transition-colors',
                        isChildActive(pathname, href, subHref)
                          ? 'bg-primary text-primary-foreground font-medium'
                          : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                      )}
                    >
                      <SubIcon className="h-3.5 w-3.5 shrink-0" />
                      {subLabel}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                pathname.startsWith(href)
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </Link>
          ))}
        </nav>

        <SidebarBackup />

        <div className="p-2 border-t">
          <button
            onClick={() => signOut({ callbackUrl: '/login' })}
            className="flex w-full items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            Esci
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 overflow-auto pb-14 md:pb-0">
        {children}
      </div>

      {/* Bottom nav mobile */}
      <nav className="fixed bottom-0 inset-x-0 md:hidden bg-card border-t grid grid-cols-5 z-50">
        {nav.slice(0, 5).map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex flex-col items-center gap-0.5 py-2 text-[10px]',
              pathname.startsWith(href) ? 'text-primary' : 'text-muted-foreground'
            )}
          >
            <Icon className="h-5 w-5" />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  )
}
