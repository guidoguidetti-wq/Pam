'use client'

import Link from 'next/link'
import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { CalendarDays, Building2, Users, Tag, FolderOpen, FileText, LogOut, ListChecks, LayoutDashboard, Receipt, CheckSquare, Landmark, KeyRound, ChevronDown, ArrowLeftRight, BarChart3, Tags, Settings, Menu, X, CalendarClock } from 'lucide-react'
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
  { href: '/scadenze', label: 'Scadenze', icon: CalendarClock },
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

// Voci fisse nella barra in basso su mobile (le altre sono nel menu "Altro")
const NAV_MOBILE = ['/dashboard', '/calendario', '/attivita', '/todo']
const navMobile = NAV_MOBILE.map(h => nav.find(n => n.href === h)!)

/** Voce di sottomenu attiva: corrispondenza esatta, o prefisso per le voci diverse dalla radice del gruppo */
function isChildActive(pathname: string, parentHref: string, href: string) {
  if (href === parentHref) return pathname === href
  return pathname === href || pathname.startsWith(href + '/')
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [aperti, setAperti] = useState<Record<string, boolean>>({})
  const [menuMobile, setMenuMobile] = useState(false)

  // Chiude il menu mobile al cambio pagina
  useEffect(() => { setMenuMobile(false) }, [pathname])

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

      {/* Menu completo mobile (pulsante "Altro") */}
      {menuMobile && (
        <div className="fixed inset-0 z-40 md:hidden" onClick={() => setMenuMobile(false)}>
          <div className="absolute inset-0 bg-black/40" />
          <div
            className="absolute bottom-14 inset-x-0 max-h-[75vh] overflow-y-auto bg-card border-t rounded-t-xl p-2 space-y-0.5"
            onClick={e => e.stopPropagation()}
          >
            {nav.flatMap(({ href, label, icon, children: sub }) =>
              sub
                ? [
                    { href, label, icon, gruppo: true, attivo: false },
                    ...sub.map(s => ({ ...s, gruppo: false, sotto: true, attivo: isChildActive(pathname, href, s.href) })),
                  ]
                : [{ href, label, icon, gruppo: false, attivo: pathname.startsWith(href) }]
            ).map(({ href, label, icon: Icon, gruppo, attivo, ...r }) => gruppo ? (
              <div key={`g-${href}`} className="flex items-center gap-3 px-3 pt-3 pb-1 text-xs font-semibold text-muted-foreground uppercase">
                <Icon className="h-4 w-4" />
                {label}
              </div>
            ) : (
              <Link
                key={href + label}
                href={href}
                onClick={() => setMenuMobile(false)}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium',
                  'sotto' in r && 'ml-6',
                  attivo ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-accent'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </Link>
            ))}
            <button
              onClick={() => signOut({ callbackUrl: '/login' })}
              className="flex w-full items-center gap-3 px-3 py-2.5 mt-1 border-t rounded-md text-sm font-medium text-muted-foreground hover:bg-accent"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              Esci
            </button>
          </div>
        </div>
      )}

      {/* Bottom nav mobile */}
      <nav className="fixed bottom-0 inset-x-0 md:hidden bg-card border-t grid grid-cols-5 z-50">
        {navMobile.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={() => setMenuMobile(false)}
            className={cn(
              'flex flex-col items-center gap-0.5 py-2 text-[10px]',
              pathname.startsWith(href) && !menuMobile ? 'text-primary' : 'text-muted-foreground'
            )}
          >
            <Icon className="h-5 w-5" />
            {label}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setMenuMobile(v => !v)}
          className={cn(
            'flex flex-col items-center gap-0.5 py-2 text-[10px]',
            menuMobile || !navMobile.some(n => pathname.startsWith(n.href)) ? 'text-primary' : 'text-muted-foreground'
          )}
        >
          {menuMobile ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          Altro
        </button>
      </nav>
    </div>
  )
}
