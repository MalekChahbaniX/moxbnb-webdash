'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BadgePercent, CalendarDays, CalendarCheck, ChartLine, Home, LayoutDashboard, LogOut, Menu,
  MessageSquare, Mountain, Users, Wallet, Wrench, X, ArrowLeft,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import MessageNotification from '@/components/moxbnb/MessageNotification';

export type ProRole = 'host' | 'provider';

type NavItem = { name: string; href: string; icon: React.ComponentType<{ className?: string }> };

const NAV: Record<ProRole, Array<{ title: string; items: NavItem[] }>> = {
  host: [
    { title: 'Activité', items: [
      { name: 'Tableau de bord', href: '/host/dashboard', icon: LayoutDashboard },
      { name: 'Réservations', href: '/host/bookings', icon: CalendarCheck },
      { name: 'Calendrier', href: '/host/calendar', icon: CalendarDays },
      { name: 'Messages', href: '/host/messages', icon: MessageSquare },
    ] },
    { title: 'Offres', items: [
      { name: 'Mes logements', href: '/host/listings', icon: Home },
      { name: 'Promotions', href: '/host/promotions', icon: BadgePercent },
    ] },
    { title: 'Suivi', items: [
      { name: 'Revenus', href: '/host/earnings', icon: Wallet },
      { name: 'Statistiques', href: '/host/analytics', icon: ChartLine },
      { name: 'Clients', href: '/host/clients', icon: Users },
    ] },
  ],
  provider: [
    { title: 'Activité', items: [
      { name: 'Tableau de bord', href: '/provider/dashboard', icon: LayoutDashboard },
      { name: 'Réservations', href: '/provider/bookings', icon: CalendarCheck },
      { name: 'Calendrier', href: '/provider/calendar', icon: CalendarDays },
      { name: 'Messages', href: '/provider/messages', icon: MessageSquare },
    ] },
    { title: 'Offres', items: [
      { name: 'Mes services', href: '/provider/services', icon: Wrench },
      { name: 'Mes expériences', href: '/provider/experiences', icon: Mountain },
      { name: 'Promotions', href: '/provider/promotions', icon: BadgePercent },
    ] },
    { title: 'Suivi', items: [
      { name: 'Revenus', href: '/provider/earnings', icon: Wallet },
      { name: 'Statistiques', href: '/provider/analytics', icon: ChartLine },
      { name: 'Clients', href: '/provider/clients', icon: Users },
    ] },
  ],
};

const isActive = (pathname: string, href: string) =>
  pathname === href || (pathname.startsWith(href + '/') && !href.endsWith('/dashboard'));

function initials(user: any) {
  const s = [user?.firstName, user?.lastName].filter(Boolean).map((w: string) => w[0]).join('');
  return (s || 'M').toUpperCase();
}

export function ProSidebar({ role, onClose }: { role: ProRole; onClose?: () => void }) {
  const pathname = usePathname() || '';
  const { user } = useAuth();
  return (
    <div className="flex h-full flex-col bg-card">
      <div className="flex h-[72px] flex-shrink-0 items-center justify-between px-5">
        <Link href={`/${role}/dashboard`} onClick={onClose} className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" className="h-9 w-9" />
          <div className="leading-tight">
            <div className="text-[17px] font-extrabold tracking-tight text-ink">MoxBNB</div>
            <div className="text-[11.5px] font-bold text-coral-dark">{role === 'host' ? 'Espace hôte' : 'Espace prestataire'}</div>
          </div>
        </Link>
        <button onClick={onClose} className="rounded-full p-2 text-muted-foreground hover:bg-secondary md:hidden" aria-label="Fermer le menu">
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4 pt-2">
        {NAV[role].map((group) => (
          <div key={group.title}>
            <div className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80">{group.title}</div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    className={cn(
                      'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-semibold transition-colors',
                      active ? 'bg-ink text-white shadow-sm' : 'text-foreground/75 hover:bg-secondary hover:text-foreground',
                    )}
                  >
                    <item.icon className={cn('h-[18px] w-[18px] flex-shrink-0', active ? 'text-coral' : 'text-muted-foreground group-hover:text-foreground')} />
                    {item.name}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="flex-shrink-0 border-t border-border p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          {user?.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatar} alt="" className="h-10 w-10 rounded-full object-cover" />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-coral-soft text-sm font-extrabold text-coral-dark">{initials(user)}</div>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold">{[user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Mon compte'}</div>
            <div className="truncate text-xs text-muted-foreground">{user?.email}</div>
          </div>
        </div>
        <Link href="/" onClick={onClose} className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Retour au site
        </Link>
      </div>
    </div>
  );
}

export function ProHeader({ role, onMenuClick }: { role: ProRole; onMenuClick?: () => void }) {
  const pathname = usePathname() || '';
  const { logout } = useAuth();
  const router = useRouter();
  const current = NAV[role].flatMap((g) => g.items).find((i) => isActive(pathname, i.href));

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error('Logout failed:', error);
      ['token', 'refreshToken', 'user'].forEach((k) => {
        localStorage.removeItem(k);
        sessionStorage.removeItem(k);
      });
    }
    router.push('/login');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-sand/85 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-4 md:px-8">
        <button onClick={onMenuClick} className="rounded-full p-2 text-foreground hover:bg-secondary md:hidden" aria-label="Ouvrir le menu">
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1 truncate text-[15px] font-bold text-foreground/80">{current?.name}</div>
        <MessageNotification />
        <button
          onClick={handleLogout}
          className="flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2 text-sm font-semibold hover:bg-secondary"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Déconnexion</span>
        </button>
      </div>
    </header>
  );
}

/** Sidebar + header + content of the host and provider spaces. */
export function ProShell({ role, children }: { role: ProRole; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-sand">
      {open && <div className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={() => setOpen(false)} />}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-[264px] border-r border-border transition-transform duration-300 md:translate-x-0',
          open ? 'translate-x-0 shadow-2xl' : '-translate-x-full',
        )}
      >
        <ProSidebar role={role} onClose={() => setOpen(false)} />
      </aside>
      <div className="flex min-h-screen flex-col md:pl-[264px]">
        <ProHeader role={role} onMenuClick={() => setOpen(true)} />
        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
