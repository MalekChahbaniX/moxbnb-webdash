'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarCheck,
  CalendarDays,
  Check,
  CircleDollarSign,
  Clock,
  Hourglass,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { fetchHostBookings, resolveMediaUrl, updateHostBookingStatus } from '@/services/hostService';
import { cn } from '@/lib/utils';
import { Avatar, Booking, day, money, toBooking } from './ProDashboard';
import type { ProRole } from './ProShell';

type Tab = 'pending' | 'upcoming' | 'past' | 'cancelled' | 'all';
type Kind = 'all' | Booking['kind'];

const KIND_LABEL: Record<Booking['kind'], string> = {
  listing: 'Logement',
  experience: 'Expérience',
  service: 'Service',
};

const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: 'À traiter', cls: 'bg-amber-50 text-amber-800' },
  confirmed: { label: 'Confirmée', cls: 'bg-green-soft text-green-800' },
  completed: { label: 'Terminée', cls: 'bg-secondary text-foreground/70' },
  cancelled: { label: 'Annulée', cls: 'bg-red-50 text-red-700' },
  refunded: { label: 'Remboursée', cls: 'bg-red-50 text-red-700' },
};

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/** A confirmed booking whose last day is before today is over. */
const isOver = (b: Booking) => {
  const last = b.end || b.start;
  return !!last && last < startOfToday();
};

const tabOf = (b: Booking): Exclude<Tab, 'all'> => {
  if (b.status === 'pending') return 'pending';
  if (b.status === 'cancelled' || b.status === 'refunded') return 'cancelled';
  if (b.status === 'completed' || isOver(b)) return 'past';
  return 'upcoming';
};

const nights = (b: Booking) =>
  b.kind === 'listing' && b.start && b.end ? Math.max(1, Math.round((b.end.getTime() - b.start.getTime()) / 86400000)) : 0;

const dateText = (b: Booking) => {
  if (!b.start) return 'Date à définir';
  const year = b.start.getFullYear() !== new Date().getFullYear() ? ` ${b.start.getFullYear()}` : '';
  if (b.kind === 'listing' && b.end && b.end.getTime() !== b.start.getTime()) return `${day(b.start)} → ${day(b.end)}${year}`;
  const time = b.start.getHours() || b.start.getMinutes() ? ` · ${b.start.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : '';
  return `${day(b.start)}${year}${time}`;
};

/** Bookings page of the host and provider spaces, in the style of the app's trips screen. */
export function ProBookings({ role }: { role: ProRole }) {
  const { toast } = useToast();
  const base = role === 'host' ? '/host' : '/provider';
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab | null>(null);
  const [kind, setKind] = useState<Kind>('all');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [confirmRefuse, setConfirmRefuse] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { items } = await fetchHostBookings({ limit: 200 });
      setBookings((items || []).map(toBooking).filter((b) => b.id));
      setError(null);
    } catch (e: any) {
      setError(e?.message || 'Impossible de charger les réservations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c = { pending: 0, upcoming: 0, past: 0, cancelled: 0, all: bookings.length };
    for (const b of bookings) c[tabOf(b)] += 1;
    return c;
  }, [bookings]);

  // Open on the requests to answer when there are some.
  const activeTab: Tab = tab ?? (counts.pending ? 'pending' : 'upcoming');

  const kinds = useMemo(() => Array.from(new Set(bookings.map((b) => b.kind))), [bookings]);

  const revenue = useMemo(
    () => bookings.filter((b) => b.status === 'confirmed' || b.status === 'completed').reduce((sum, b) => sum + b.price, 0),
    [bookings],
  );

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = bookings.filter(
      (b) =>
        (activeTab === 'all' || tabOf(b) === activeTab) &&
        (kind === 'all' || b.kind === kind) &&
        (!q || b.title.toLowerCase().includes(q) || b.client.name.toLowerCase().includes(q) || (b.client.email || '').toLowerCase().includes(q)),
    );
    // Coming dates first in "à venir" and "à traiter"; most recent first elsewhere.
    const soonest = activeTab === 'upcoming' || activeTab === 'pending';
    return rows.sort((a, b) =>
      soonest
        ? (a.start?.getTime() ?? Infinity) - (b.start?.getTime() ?? Infinity)
        : (b.start?.getTime() ?? b.createdAt.getTime()) - (a.start?.getTime() ?? a.createdAt.getTime()),
    );
  }, [bookings, activeTab, kind, query]);

  const setStatus = async (b: Booking, status: 'confirmed' | 'cancelled' | 'completed') => {
    setBusy((x) => ({ ...x, [b.id]: true }));
    try {
      await updateHostBookingStatus(b.id, status);
      setBookings((rows) => rows.map((x) => (x.id === b.id ? { ...x, status } : x)));
      toast({
        title: status === 'confirmed' ? 'Réservation acceptée' : status === 'cancelled' ? 'Demande refusée' : 'Réservation terminée',
        description: status === 'confirmed' ? `${b.client.name} est prévenu.` : undefined,
      });
    } catch (e: any) {
      toast({ title: 'Mise à jour impossible', description: e?.response?.data?.error || e?.message || 'Réessayez dans un instant.', variant: 'destructive' });
    } finally {
      setBusy((x) => ({ ...x, [b.id]: false }));
      setConfirmRefuse(null);
    }
  };

  const tabs: { key: Tab; label: string }[] = [
    { key: 'pending', label: 'À traiter' },
    { key: 'upcoming', label: 'À venir' },
    { key: 'past', label: 'Passées' },
    { key: 'cancelled', label: 'Annulées' },
    { key: 'all', label: 'Toutes' },
  ];

  const stats = [
    { label: 'À traiter', value: counts.pending, icon: Hourglass, tint: '#B45309', onClick: () => setTab('pending') },
    { label: 'À venir', value: counts.upcoming, icon: CalendarCheck, tint: '#12A150', onClick: () => setTab('upcoming') },
    { label: 'Passées', value: counts.past, icon: CalendarDays, tint: '#2563EB', onClick: () => setTab('past') },
    { label: 'Revenus confirmés', value: money(revenue), icon: CircleDollarSign, tint: '#FF385C' },
  ];

  const emptyText: Record<Tab, string> = {
    pending: 'Aucune demande à traiter. Les nouvelles demandes apparaîtront ici.',
    upcoming: 'Aucune réservation à venir pour le moment.',
    past: 'Aucune réservation passée.',
    cancelled: 'Aucune réservation annulée.',
    all: "Vous n'avez pas encore de réservation.",
  };

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold md:text-[34px]">Réservations</h1>
        <p className="mt-1 text-muted-foreground">
          {role === 'host' ? 'Les séjours réservés dans vos logements.' : 'Les réservations de vos expériences et services.'}
        </p>
      </div>

      {/* ── Stats ── */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, tint, onClick }) => {
          const content = (
            <>
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ backgroundColor: `${tint}18` }}>
                <Icon className="h-5 w-5" style={{ color: tint }} />
              </span>
              <span className="mt-3 block truncate text-2xl font-extrabold">{loading ? '–' : value}</span>
              <span className="block text-sm font-semibold text-muted-foreground">{label}</span>
            </>
          );
          return onClick ? (
            <button key={label} onClick={onClick} className="rounded-3xl border border-border bg-card p-4 text-start transition hover:-translate-y-0.5 hover:shadow-md">
              {content}
            </button>
          ) : (
            <div key={label} className="rounded-3xl border border-border bg-card p-4">
              {content}
            </div>
          );
        })}
      </div>

      {/* ── Tabs, kind filter, search ── */}
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Statut">
          {tabs.map(({ key, label }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                role="tab"
                aria-selected={active}
                onClick={() => setTab(key)}
                className={cn(
                  'inline-flex flex-shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold transition-colors',
                  active ? 'border-ink bg-ink text-white' : 'border-border bg-card text-foreground/80 hover:border-ink/40',
                )}
              >
                {label}
                <span className={cn('rounded-full px-1.5 text-xs', active ? 'bg-white/20' : 'bg-secondary', key === 'pending' && counts.pending > 0 && !active && 'bg-coral text-white')}>
                  {counts[key]}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          {kinds.length > 1 && (
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as Kind)}
              aria-label="Type d'offre"
              className="h-11 rounded-full border border-border bg-card px-4 text-sm font-semibold"
            >
              <option value="all">Toutes les offres</option>
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}s
                </option>
              ))}
            </select>
          )}
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Client ou offre…"
              aria-label="Rechercher une réservation"
              className="h-11 w-full rounded-full border border-border bg-card pe-4 ps-11 text-sm font-medium placeholder:font-normal placeholder:text-muted-foreground focus:border-ink focus:outline-none focus:ring-2 focus:ring-coral/25"
            />
          </div>
        </div>
      </div>

      {/* ── List ── */}
      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-3xl bg-secondary" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-3xl border border-border bg-card p-10 text-center">
          <p className="text-lg font-extrabold">Les réservations n'ont pas pu être chargées</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          <button onClick={load} className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-bold text-white hover:bg-ink/85">
            <RefreshCw className="h-4 w-4" /> Réessayer
          </button>
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sand">
            <CalendarDays className="h-7 w-7 text-muted-foreground" />
          </span>
          <p className="mt-4 text-lg font-extrabold">{query || kind !== 'all' ? 'Aucun résultat' : 'Rien ici pour le moment'}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            {query || kind !== 'all' ? 'Essayez un autre nom ou retirez le filtre.' : emptyText[activeTab]}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {list.map((b) => {
            const st = STATUS[b.status] || { label: b.status, cls: 'bg-secondary' };
            const n = nights(b);
            const working = !!busy[b.id];
            return (
              <li key={b.id} className="rounded-3xl border border-border bg-card p-4 md:p-5">
                <div className="flex gap-4">
                  {b.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={resolveMediaUrl(b.image)} alt="" className="h-20 w-20 flex-shrink-0 rounded-2xl object-cover md:h-24 md:w-24" />
                  ) : (
                    <div className="h-20 w-20 flex-shrink-0 rounded-2xl bg-secondary md:h-24 md:w-24" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-extrabold', st.cls)}>{st.label}</span>
                      <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{KIND_LABEL[b.kind]}</span>
                    </div>
                    <h3 className="mt-1 line-clamp-1 text-lg font-extrabold">{b.title}</h3>
                    <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold text-foreground/80">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="h-4 w-4 text-muted-foreground" />
                        {dateText(b)}
                        {n > 0 && <span className="font-medium text-muted-foreground">· {n} nuit{n > 1 ? 's' : ''}</span>}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-4 w-4 text-muted-foreground" />
                        {b.guests} {b.kind === 'listing' ? `voyageur${b.guests > 1 ? 's' : ''}` : `personne${b.guests > 1 ? 's' : ''}`}
                      </span>
                    </p>
                  </div>
                  <div className="hidden flex-shrink-0 text-end sm:block">
                    <p className="whitespace-nowrap text-xl font-extrabold">{money(b.price)}</p>
                    <p className={cn('mt-0.5 text-xs font-bold', b.paid ? 'text-green-700' : 'text-muted-foreground')}>
                      {b.paid ? 'Payé' : 'Paiement à venir'}
                    </p>
                  </div>
                </div>

                {b.notes && (
                  <p className="mt-3 rounded-2xl bg-sand px-4 py-3 text-sm">
                    <span className="font-bold">Demande du client : </span>
                    {b.notes}
                  </p>
                )}

                <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 md:flex-row md:items-center md:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={b.client.name} src={b.client.avatar} size={40} />
                    <div className="min-w-0">
                      <p className="truncate font-bold">{b.client.name}</p>
                      <p className="flex flex-wrap gap-x-3 text-xs font-medium text-muted-foreground">
                        {b.client.phone && (
                          <a href={`tel:${b.client.phone}`} className="inline-flex items-center gap-1 hover:text-ink">
                            <Phone className="h-3 w-3" />
                            {b.client.phone}
                          </a>
                        )}
                        {b.client.email && (
                          <a href={`mailto:${b.client.email}`} className="inline-flex min-w-0 items-center gap-1 hover:text-ink">
                            <Mail className="h-3 w-3 flex-shrink-0" />
                            <span className="truncate">{b.client.email}</span>
                          </a>
                        )}
                        {!b.client.phone && !b.client.email && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Demandé le {day(b.createdAt)}
                          </span>
                        )}
                      </p>
                    </div>
                    <p className="ms-auto flex-shrink-0 whitespace-nowrap text-end text-lg font-extrabold sm:hidden">{money(b.price)}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {b.client.id && (
                      <Link
                        href={`${base}/messages?with=${b.client.id}`}
                        className="inline-flex h-10 flex-1 items-center justify-center md:flex-none gap-2 rounded-full border border-border px-4 text-sm font-bold hover:border-ink"
                      >
                        <MessageCircle className="h-4 w-4" /> Message
                      </Link>
                    )}
                    {b.status === 'pending' &&
                      (confirmRefuse === b.id ? (
                        <>
                          <span className="w-full text-sm font-semibold md:w-auto">Refuser cette demande ?</span>
                          <button
                            disabled={working}
                            onClick={() => setStatus(b, 'cancelled')}
                            className="inline-flex h-10 flex-1 items-center justify-center md:flex-none rounded-full bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            Oui, refuser
                          </button>
                          <button onClick={() => setConfirmRefuse(null)} className="inline-flex h-10 flex-1 items-center justify-center md:flex-none rounded-full px-3 text-sm font-bold hover:bg-secondary">
                            Annuler
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            disabled={working}
                            onClick={() => setConfirmRefuse(b.id)}
                            className="inline-flex h-10 flex-1 items-center justify-center md:flex-none gap-1.5 rounded-full border border-border px-4 text-sm font-bold hover:border-red-300 hover:text-red-700 disabled:opacity-50"
                          >
                            <X className="h-4 w-4" /> Refuser
                          </button>
                          <button
                            disabled={working}
                            onClick={() => setStatus(b, 'confirmed')}
                            className="inline-flex h-10 flex-1 items-center justify-center md:flex-none gap-1.5 rounded-full bg-coral px-5 text-sm font-bold text-white hover:bg-coral-dark disabled:opacity-50"
                          >
                            <Check className="h-4 w-4" /> Accepter
                          </button>
                        </>
                      ))}
                    {b.status === 'confirmed' && isOver(b) && (
                      <button
                        disabled={working}
                        onClick={() => setStatus(b, 'completed')}
                        className="inline-flex h-10 flex-1 items-center justify-center md:flex-none gap-1.5 rounded-full bg-ink px-4 text-sm font-bold text-white hover:bg-ink/85 disabled:opacity-50"
                      >
                        <Check className="h-4 w-4" /> Marquer comme terminée
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
