'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { CalendarClock, ChevronDown, Crown, Mail, MessageCircle, Phone, RefreshCw, Search, Sparkles, Users, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Avatar, Booking, day, money } from './ProDashboard';
import { earns, startOfDay, useProBookings } from './proData';
import type { ProRole } from './ProShell';

type Client = {
  key: string;
  id?: string;
  name: string;
  avatar?: string;
  email?: string;
  phone?: string;
  bookings: Booking[];
  count: number;
  spent: number;
  first: Date;
  last: Date;
  next?: Date;
  offers: string[];
};

type Filter = 'all' | 'loyal' | 'upcoming' | 'inactive';
type Sort = 'recent' | 'spent' | 'count';

const INACTIVE_DAYS = 90;

const STATUS_LABEL: Record<string, string> = {
  pending: 'À traiter',
  confirmed: 'Confirmée',
  completed: 'Terminée',
  cancelled: 'Annulée',
  refunded: 'Remboursée',
};

function groupClients(bookings: Booking[]): Client[] {
  const today = startOfDay(new Date());
  const map = new Map<string, Booking[]>();
  for (const b of bookings) {
    const k = b.client.id || `name:${b.client.name}`;
    map.set(k, [...(map.get(k) || []), b]);
  }
  return Array.from(map.entries()).map(([key, rows]) => {
    const live = rows.filter(earns);
    const sorted = [...rows].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const c = sorted[0].client;
    const upcoming = live.filter((b) => b.start && b.start >= today).sort((a, b) => (a.start as Date).getTime() - (b.start as Date).getTime());
    return {
      key,
      id: c.id,
      name: c.name,
      avatar: c.avatar,
      email: rows.find((b) => b.client.email)?.client.email,
      phone: rows.find((b) => b.client.phone)?.client.phone,
      bookings: sorted,
      count: live.length,
      spent: live.reduce((s, b) => s + b.price, 0),
      first: sorted[sorted.length - 1].createdAt,
      last: sorted[0].createdAt,
      next: upcoming[0]?.start,
      offers: Array.from(new Set(live.map((b) => b.title))),
    };
  });
}

/** Clients of the host and provider spaces, built from their bookings. */
export function ProClients({ role }: { role: ProRole }) {
  const base = role === 'host' ? '/host' : '/provider';
  const { bookings, loading, error, reload } = useProBookings();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('recent');
  const [open, setOpen] = useState<string | null>(null);

  const clients = useMemo(() => groupClients(bookings), [bookings]);

  const inactiveSince = useMemo(() => new Date(Date.now() - INACTIVE_DAYS * 86400000), []);
  const isLoyal = (c: Client) => c.count >= 2;
  const isInactive = (c: Client) => c.last < inactiveSince && !c.next;

  const counts = useMemo(
    () => ({
      all: clients.length,
      loyal: clients.filter(isLoyal).length,
      upcoming: clients.filter((c) => c.next).length,
      inactive: clients.filter(isInactive).length,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clients, inactiveSince],
  );

  const stats = useMemo(() => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const paying = clients.filter((c) => c.count > 0);
    return {
      total: clients.length,
      loyal: counts.loyal,
      average: paying.length ? paying.reduce((s, c) => s + c.spent, 0) / paying.length : 0,
      fresh: clients.filter((c) => c.first >= monthStart).length,
    };
  }, [clients, counts.loyal]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clients
      .filter((c) => filter === 'all' || (filter === 'loyal' && isLoyal(c)) || (filter === 'upcoming' && !!c.next) || (filter === 'inactive' && isInactive(c)))
      .filter((c) => !q || c.name.toLowerCase().includes(q) || (c.email || '').toLowerCase().includes(q) || (c.phone || '').includes(q) || c.offers.some((o) => o.toLowerCase().includes(q)))
      .sort((a, b) => (sort === 'spent' ? b.spent - a.spent : sort === 'count' ? b.count - a.count : b.last.getTime() - a.last.getTime()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clients, filter, sort, query, inactiveSince]);

  const tiles = [
    { label: 'Clients', value: String(stats.total), icon: Users, tint: '#2563EB' },
    { label: 'Clients fidèles', value: String(stats.loyal), icon: Crown, tint: '#B45309', hint: '2 réservations ou plus' },
    { label: 'Dépense moyenne', value: money(stats.average), icon: Wallet, tint: '#12A150' },
    { label: 'Nouveaux ce mois', value: String(stats.fresh), icon: Sparkles, tint: '#FF385C' },
  ];

  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: 'Tous' },
    { key: 'loyal', label: 'Fidèles' },
    { key: 'upcoming', label: 'Séjour à venir' },
    { key: 'inactive', label: 'Inactifs' },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold md:text-[34px]">Clients</h1>
        <p className="mt-1 text-muted-foreground">Les personnes qui ont réservé vos offres, et ce qu'elles ont réservé.</p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(({ label, value, icon: Icon, tint, hint }) => (
          <div key={label} className="min-w-0 rounded-3xl border border-border bg-card p-4" title={hint}>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ backgroundColor: `${tint}18` }}>
              <Icon className="h-5 w-5" style={{ color: tint }} />
            </span>
            <span className="mt-3 block truncate text-2xl font-extrabold">{loading ? '–' : value}</span>
            <span className="block text-sm font-semibold text-muted-foreground">{label}</span>
          </div>
        ))}
      </div>

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Filtre">
          {filters.map(({ key, label }) => {
            const active = filter === key;
            return (
              <button
                key={key}
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(key)}
                className={cn(
                  'inline-flex flex-shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold transition-colors',
                  active ? 'border-ink bg-ink text-white' : 'border-border bg-card text-foreground/80 hover:border-ink/40',
                )}
              >
                {label}
                <span className={cn('rounded-full px-1.5 text-xs', active ? 'bg-white/20' : 'bg-secondary')}>{counts[key]}</span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Trier" className="h-11 rounded-full border border-border bg-card px-4 text-sm font-semibold">
            <option value="recent">Réservation la plus récente</option>
            <option value="spent">Meilleurs clients</option>
            <option value="count">Plus de réservations</option>
          </select>
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nom, e-mail, téléphone, offre…"
              aria-label="Rechercher un client"
              className="h-11 w-full rounded-full border border-border bg-card pe-4 ps-11 text-sm font-medium placeholder:font-normal placeholder:text-muted-foreground focus:border-ink focus:outline-none focus:ring-2 focus:ring-coral/25"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-3xl bg-secondary" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-3xl border border-border bg-card p-10 text-center">
          <p className="text-lg font-extrabold">Les clients n'ont pas pu être chargés</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          <button onClick={reload} className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-bold text-white hover:bg-ink/85">
            <RefreshCw className="h-4 w-4" /> Réessayer
          </button>
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sand">
            <Users className="h-7 w-7 text-muted-foreground" />
          </span>
          <p className="mt-4 text-lg font-extrabold">{clients.length ? 'Aucun résultat' : 'Pas encore de client'}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            {clients.length ? 'Essayez un autre nom ou un autre filtre.' : 'Vos clients apparaîtront ici dès la première réservation.'}
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 items-start gap-3 md:grid-cols-2">
          {list.map((c) => {
            const expanded = open === c.key;
            return (
              <li key={c.key} className="min-w-0 rounded-3xl border border-border bg-card p-5">
                <div className="flex items-start gap-3">
                  <Avatar name={c.name} src={c.avatar} size={48} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-lg font-extrabold">{c.name}</h3>
                      {isLoyal(c) && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-extrabold text-amber-800">
                          <Crown className="h-3 w-3" /> Fidèle
                        </span>
                      )}
                      {isInactive(c) && <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-bold text-foreground/60">Inactif</span>}
                    </div>
                    <p className="flex flex-wrap gap-x-3 text-xs font-medium text-muted-foreground">
                      {c.phone && (
                        <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1 hover:text-ink">
                          <Phone className="h-3 w-3" /> {c.phone}
                        </a>
                      )}
                      {c.email && (
                        <a href={`mailto:${c.email}`} className="inline-flex min-w-0 items-center gap-1 hover:text-ink">
                          <Mail className="h-3 w-3 flex-shrink-0" /> <span className="truncate">{c.email}</span>
                        </a>
                      )}
                    </p>
                  </div>
                  {c.id && (
                    <Link
                      href={`${base}/messages?with=${c.id}`}
                      aria-label={`Écrire à ${c.name}`}
                      className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-border hover:border-ink"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </Link>
                  )}
                </div>

                {c.next && (
                  <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-green-soft px-3 py-1 text-xs font-extrabold text-green-800">
                    <CalendarClock className="h-3.5 w-3.5" /> Prochaine venue le {day(c.next)}
                  </p>
                )}

                <dl className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-sand p-3 text-center">
                  <div>
                    <dt className="text-xs font-semibold text-muted-foreground">Réservations</dt>
                    <dd className="text-lg font-extrabold">{c.count}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs font-semibold text-muted-foreground">Dépensé</dt>
                    <dd className="truncate text-lg font-extrabold">{money(c.spent)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-muted-foreground">Dernière</dt>
                    <dd className="text-lg font-extrabold">{day(c.last)}</dd>
                  </div>
                </dl>

                {c.offers.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {c.offers.slice(0, 3).map((o) => (
                      <span key={o} className="max-w-full truncate rounded-full border border-border px-2.5 py-1 text-xs font-semibold">
                        {o}
                      </span>
                    ))}
                    {c.offers.length > 3 && <span className="px-1 py-1 text-xs font-bold text-muted-foreground">+{c.offers.length - 3}</span>}
                  </div>
                )}

                <button
                  onClick={() => setOpen(expanded ? null : c.key)}
                  aria-expanded={expanded}
                  className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-foreground/80 hover:text-ink"
                >
                  {expanded ? "Masquer l'historique" : `Historique (${c.bookings.length})`}
                  <ChevronDown className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')} />
                </button>
                {expanded && (
                  <ul className="mt-2 divide-y divide-border rounded-2xl border border-border">
                    {c.bookings.map((b) => (
                      <li key={b.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                        <div className="min-w-0">
                          <p className="truncate font-bold">{b.title}</p>
                          <p className="text-xs font-medium text-muted-foreground">
                            {b.start ? (b.kind === 'listing' && b.end ? `${day(b.start)} → ${day(b.end)}` : day(b.start)) : day(b.createdAt)} · {STATUS_LABEL[b.status] || b.status}
                          </p>
                        </div>
                        <span className={cn('flex-shrink-0 font-extrabold', !earns(b) && 'text-muted-foreground line-through')}>{money(b.price)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
