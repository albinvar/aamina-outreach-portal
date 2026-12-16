import { Contact, Layers, LogOut, Radar, Send, Settings } from 'lucide-react'
import { api } from '@/lib/api'
import { usePoll } from '@/lib/hooks'
import { cn } from '@/lib/utils'
import type { User } from '@/App'

export default function Shell({ user, onLogout, route, children }: { user: User; onLogout: () => void; route: string; children: React.ReactNode }) {
  const { data: q } = usePoll(() => api<{ approval: number; ready: number }>('/outreach/summary'), [], () => false)
  const nav = [
    { to: '/', label: 'Batches', icon: Layers, active: route === '/' || route.startsWith('/batch') || route.startsWith('/lead') },
    { to: '/outreach', label: 'Outreach', icon: Send, active: route.startsWith('/outreach'), count: (q?.approval ?? 0) },
    { to: '/crm', label: 'CRM', icon: Contact, active: route.startsWith('/crm') },
    { to: '/settings', label: 'Settings', icon: Settings, active: route.startsWith('/settings') },
  ]
  const Brand = (
    <a href="#/" className="flex items-center gap-2.5">
      <span className="grid size-8 place-items-center rounded-lg bg-[var(--brand)] text-white"><Radar className="size-[18px]" /></span>
      <span className="text-[17px] font-semibold tracking-tight text-white">Outreach</span>
    </a>
  )
  return (
    <div className="min-h-screen lg:pl-60">
      {/* desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col bg-[#14161b] px-3 py-5 lg:flex">
        <div className="px-2 pb-6">{Brand}</div>
        <nav className="grid gap-0.5" aria-label="Main">
          {nav.map((n) => (
            <a key={n.to} href={'#' + n.to} aria-current={n.active ? 'page' : undefined}
              className={cn('relative flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] text-white/60 transition-colors hover:bg-white/5 hover:text-white', n.active && 'bg-white/10 text-white')}>
              {n.active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-[var(--brand)]" />}
              <n.icon className="size-[18px]" />{n.label}
              {!!n.count && <span className="ml-auto rounded-full bg-[var(--brand)] px-2 py-0.5 text-xs font-medium text-white">{n.count}</span>}
            </a>))}
        </nav>
        <div className="mt-auto grid gap-2 border-t border-white/10 px-2 pt-4">
          <div className="truncate text-sm text-white/70" title={user.email}>{user.email}</div>
          <button onClick={onLogout} className="flex items-center gap-2 text-sm text-white/50 transition-colors hover:text-white"><LogOut className="size-4" />Sign out</button>
        </div>
      </aside>
      {/* mobile top bar */}
      <header className="sticky top-0 z-20 bg-[#14161b] px-4 py-3 lg:hidden">
        <div className="flex items-center justify-between">{Brand}<button onClick={onLogout} aria-label="Sign out" className="text-white/60"><LogOut className="size-5" /></button></div>
        <nav className="-mx-1 mt-3 flex gap-1 overflow-x-auto" aria-label="Main">
          {nav.map((n) => (
            <a key={n.to} href={'#' + n.to} className={cn('flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-sm text-white/60', n.active && 'bg-white/10 text-white')}>
              <n.icon className="size-4" />{n.label}{!!n.count && <span className="rounded-full bg-[var(--brand)] px-1.5 text-xs text-white">{n.count}</span>}
            </a>))}
        </nav>
      </header>
      <main className="mx-auto max-w-[1180px] px-4 py-7 sm:px-8 lg:py-9">{children}</main>
    </div>
  )
}
