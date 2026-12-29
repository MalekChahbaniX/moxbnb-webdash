'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, BadgePercent, CalendarDays, Check, CheckCheck, ChartLine, Compass, Home, Loader2,
  MessageSquare, Plus, Star, TrendingDown, TrendingUp, Users, Wrench, WifiOff, X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { fetchAllHostBookings, fetchHostDashboard, resolveMediaUrl, updateHostBookingStatus } from '@/services/hostService';
import { fetchProviderDashboard } from '@/services/providerService';
import { cn } from '@/lib/utils';
import type { ProRole } from './ProShell';

export type Booking = {
  id: string;
  status: string;
  kind: 'listing' | 'experience' | 'service';
  offerId?: string;
  title: string;
  image?: string;
  price: number;
  guests: number;
  start?: Date;
  end?: Date;
  createdAt: Date;
  client: { id?: string; name: string; avatar?: string; email?: string; phone?: string };
  notes?: string;
  paid: boolean;
};

export const toDate = (v: unknown) => {
  if (!v) return undefined;
  const d = new Date(String(v));
  return isNaN(d.getTime()) ? undefined : d;
};

export function toBooking(raw: any): Booking {
  const offer = raw?.listingId || raw?.experienceId || raw?.serviceId || {};
  const guest = raw?.userId && typeof raw.userId === 'object' ? raw.userId : {};
  return {
    id: String(raw?._id ?? raw?.id ?? ''),
    status: String(raw?.status || 'pending').toLowerCase(),
    kind: raw?.listingId ? 'listing' : raw?.experienceId ? 'experience' : 'service',
    offerId: offer?._id ? String(offer._id) : typeof (raw?.listingId || raw?.experienceId || raw?.serviceId) === 'string' ? String(raw.listingId || raw.experienceId || raw.serviceId) : undefined,
    title: offer?.title || 'Réservation',
    image: Array.isArray(offer?.images) ? offer.images[0] : undefined,
    price: Number(raw?.totalPrice) || 0,
    guests: Number(raw?.guests) || 1,
    start: toDate(raw?.checkIn || raw?.startDate || raw?.date),
    end: toDate(raw?.checkOut || raw?.endDate),
    createdAt: toDate(raw?.createdAt) || new Date(0),
    client: {
      id: guest?._id ? String(guest._id) : undefined,
      name: [guest?.firstName, guest?.lastName].filter(Boolean).join(' ').trim() || 'Client',
      avatar: guest?.avatar,
      email: guest?.email || undefined,
      phone: guest?.phone || undefined,
    },
    // Seed bookings carry a marker text: not a real request.
    notes: /^Moxbnb review seed\b/.test(raw?.specialRequests || '') ? undefined : raw?.specialRequests || undefined,
    paid: String(raw?.paymentStatus || '').toUpperCase() === 'COMPLETED',
  };
}

const earns = (b: Booking) => b.status !== 'cancelled' && b.status !== 'refunded';
export const money = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} TND`;
export const day = (d?: Date) => (d ? d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }).replace('.', '') : '');

function lastMonths(bookings: Booking[], count: number) {
  const now = new Date();
  const rows = Array.from({ length: count }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1);
    return { key: `${date.getFullYear()}-${date.getMonth()}`, date, revenue: 0, bookings: 0 };
  });
  const byKey = new Map(rows.map((r) => [r.key, r]));
  for (const b of bookings) {
    if (!earns(b)) continue;
    const row = byKey.get(`${b.createdAt.getFullYear()}-${b.createdAt.getMonth()}`);
    if (row) {
      row.revenue += b.price;
      row.bookings += 1;
    }
  }
  return rows;
}

export function Avatar({ name, src, size = 44 }: { name: string; src?: string; size?: number }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={resolveMediaUrl(src)} alt="" className="rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <div className="flex items-center justify-center rounded-full bg-coral-soft font-extrabold text-coral-dark" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

/** Dashboard of the host and provider spaces: revenue, requests to answer, next arrivals, tools. */
export function ProDashboard({ role }: { role: ProRole }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const base = `/${role}`;

  const [analytics, setAnalytics] = useState<any>(null);
  const [offers, setOffers] = useState<Array<{ id: string; title: string; image?: string; status?: string; rating?: number; bookings?: number }>>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [confirmRefuse, setConfirmRefuse] = useState<string | null>(null);
  const [chooser, setChooser] = useState(false);

  const load = useCallback(async () => {
    const [dash, list] = await Promise.allSettled([
      role === 'host' ? fetchHostDashboard() : fetchProviderDashboard(),
      fetchAllHostBookings(),
    ]);
    if (dash.status === 'fulfilled') {
      const d: any = dash.value || {};
      setAnalytics(d.analytics || {});
      if (role === 'host') {
        setOffers((d.listingPreviews || []).map((l: any) => ({ id: l.id, title: l.title, image: l.image, status: l.status, rating: l.rating, bookings: l.bookings })));
      } else {
        const items = [...(d.services || []), ...(d.experiences || [])];
        setOffers(items.slice(0, 4).map((s: any) => ({ id: String(s._id || s.id), title: s.title, image: s.images?.[0], status: s.status === 'PUBLISHED' ? 'active' : 'pending', rating: s.rating?.average ?? s.averageRating })));
      }
    }
    if (list.status === 'fulfilled') setBookings(list.value.map(toBooking).filter((b) => b.id));
    setFailed(dash.status === 'rejected' || list.status === 'rejected');
    setLoading(false);
  }, [role]);

  useEffect(() => { load(); }, [load]);

  const months = useMemo(() => lastMonths(bookings, 6), [bookings]);
  const thisMonth = months[months.length - 1]?.revenue ?? 0;
  const previous = months[months.length - 2]?.revenue ?? 0;
  const change = previous > 0 ? Math.round(((thisMonth - previous) / previous) * 100) : thisMonth > 0 ? 100 : 0;
  const maxMonth = Math.max(1, ...months.map((m) => m.revenue));
  const pending = useMemo(
    () => bookings.filter((b) => b.status === 'pending').sort((a, b) => (a.start?.getTime() ?? 0) - (b.start?.getTime() ?? 0)),
    [bookings],
  );
  const upcoming = useMemo(() => {
    const today = new Date(new Date().setHours(0, 0, 0, 0));
    return bookings
      .filter((b) => b.status === 'confirmed' && b.start && b.start >= today)
      .sort((a, b) => (a.start as Date).getTime() - (b.start as Date).getTime())
      .slice(0, 4);
  }, [bookings]);

  const a = analytics || {};
  const offersCount = role === 'host' ? a.totalListings ?? 0 : (a.totalServices ?? 0) + (a.totalExperiences ?? 0);
  const todayLabel = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  const setStatus = async (b: Booking, status: 'confirmed' | 'cancelled') => {
    setBusy((x) => ({ ...x, [b.id]: true }));
    try {
      await updateHostBookingStatus(b.id, status);
      setBookings((list) => list.map((x) => (x.id === b.id ? { ...x, status } : x)));
      toast({ title: status === 'confirmed' ? 'Réservation acceptée' : 'Demande refusée', description: status === 'confirmed' ? `${b.client.name} est prévenu.` : undefined });
    } catch (e: any) {
      toast({ title: 'Mise à jour impossible', description: e?.message || 'Réessayez dans un instant.', variant: 'destructive' });
    } finally {
      setBusy((x) => ({ ...x, [b.id]: false }));
      setConfirmRefuse(null);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl animate-pulse space-y-6">
        <div className="h-10 w-72 rounded-xl bg-secondary" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="h-80 rounded-3xl bg-secondary lg:col-span-2" />
          <div className="h-80 rounded-3xl bg-secondary" />
        </div>
      </div>
    );
  }

  const tools = [
    { href: `${base}/earnings`, label: 'Revenus', icon: ChartLine, tint: '#12A150' },
    { href: `${base}/calendar`, label: 'Calendrier', icon: CalendarDays, tint: '#2563EB' },
    { href: `${base}/clients`, label: 'Clients', icon: Users, tint: '#7C3AED' },
    { href: `${base}/promotions`, label: 'Promotions', icon: BadgePercent, tint: '#FF385C' },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      {/* ── Greeting ── */}
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold capitalize text-muted-foreground">{todayLabel}</p>
          <h1 className="mt-1 text-3xl font-extrabold md:text-[34px]">
            Bonjour{user?.firstName ? `, ${user.firstName}` : ''} 👋
          </h1>
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-coral-soft px-3 py-1 text-xs font-extrabold text-coral-dark">
            {role === 'host' ? <Home className="h-3.5 w-3.5" /> : <Wrench className="h-3.5 w-3.5" />}
            {role === 'host' ? 'Espace hôte' : 'Espace prestataire'}
          </span>
        </div>
        <div className="relative">
          {role === 'host' ? (
            <Link href="/host/listings/new" className="inline-flex h-12 items-center gap-2 rounded-full bg-coral px-5 font-bold text-white shadow-[0_8px_20px_-6px_rgba(255,56,92,0.6)] hover:bg-coral-dark">
              <Plus className="h-5 w-5" /> Nouveau logement
            </Link>
          ) : (
            <>
              <button onClick={() => setChooser((v) => !v)} className="inline-flex h-12 items-center gap-2 rounded-full bg-coral px-5 font-bold text-white shadow-[0_8px_20px_-6px_rgba(255,56,92,0.6)] hover:bg-coral-dark">
                <Plus className="h-5 w-5" /> Nouvelle offre
              </button>
              {chooser && (
                <div className="absolute right-0 z-20 mt-2 w-72 overflow-hidden rounded-2xl border border-border bg-card p-1.5 shadow-xl">
                  {[
                    { href: '/provider/experiences/new', icon: Compass, title: 'Une expérience', sub: 'Une activité avec date et places' },
                    { href: '/provider/services/new', icon: Wrench, title: 'Un service', sub: 'À domicile ou sur place' },
                  ].map((o) => (
                    <Link key={o.href} href={o.href} className="flex items-center gap-3 rounded-xl p-3 hover:bg-secondary">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sand"><o.icon className="h-5 w-5" /></span>
                      <span><span className="block text-sm font-bold">{o.title}</span><span className="block text-xs text-muted-foreground">{o.sub}</span></span>
                    </Link>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {failed && (
        <div className="mb-6 flex items-center gap-2 rounded-2xl bg-red-50 p-4 text-sm font-semibold text-red-700">
          <WifiOff className="h-4 w-4" /> Certaines données n&apos;ont pas pu être chargées. Rechargez la page pour réessayer.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* ── Left column ── */}
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {/* Revenue */}
          <Link href={`${base}/earnings`} className="block overflow-hidden rounded-[28px] bg-ink p-6 text-white transition hover:shadow-2xl md:p-7">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white/70">Revenus de ce mois</span>
              <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold', change < 0 ? 'bg-red-300/15 text-red-300' : 'bg-green-300/15 text-green-300')}>
                {change < 0 ? <TrendingDown className="h-3.5 w-3.5" /> : <TrendingUp className="h-3.5 w-3.5" />}
                {change > 0 ? '+' : ''}{change} %
              </span>
            </div>
            <div className="mt-2 text-4xl font-extrabold tracking-tight md:text-5xl">{money(thisMonth)}</div>
            <div className="mt-1 text-xs text-white/50">par rapport au mois dernier · réservations créées ce mois</div>

            <div className="mt-6 flex h-36 items-end gap-3">
              {months.map((m, i) => {
                const last = i === months.length - 1;
                return (
                  <div key={m.key} className="group flex h-full flex-1 flex-col items-center">
                    <div className="relative flex w-full flex-1 items-end">
                      <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-white px-1.5 py-0.5 text-[11px] font-bold text-ink opacity-0 transition group-hover:opacity-100">
                        {money(m.revenue)}
                      </span>
                      <div className={cn('w-full rounded-xl transition-all', last ? 'bg-coral' : 'bg-white/15 group-hover:bg-white/25')} style={{ height: `${Math.max(5, (m.revenue / maxMonth) * 100)}%` }} />
                    </div>
                    <span className={cn('mt-2 text-xs capitalize', last ? 'font-extrabold text-white' : 'font-semibold text-white/45')}>
                      {m.date.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 grid grid-cols-2 gap-y-4 border-t border-white/15 pt-5 sm:grid-cols-4">
              {[
                { v: a.totalBookings ?? bookings.length, l: 'Réservations' },
                { v: a.averageRating ? Number(a.averageRating).toFixed(1) : '—', l: 'Note moyenne', star: true },
                { v: offersCount, l: role === 'host' ? 'Logements' : 'Offres' },
                { v: `${a.occupancyRate ?? 0} %`, l: "Taux d'occupation" },
              ].map((s) => (
                <div key={s.l} className="text-center">
                  <div className="flex items-center justify-center gap-1 text-xl font-extrabold">
                    {s.star && <Star className="h-4 w-4 fill-amber-400 text-amber-400" />}{s.v}
                  </div>
                  <div className="text-xs text-white/55">{s.l}</div>
                </div>
              ))}
            </div>
          </Link>

          {/* Requests */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xl font-extrabold">
                Demandes à traiter
                {pending.length > 0 && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-coral px-2 text-xs font-extrabold text-white">{pending.length}</span>}
              </h2>
              <Link href={`${base}/bookings`} className="flex items-center gap-1 text-sm font-bold hover:underline">Voir tout <ArrowRight className="h-4 w-4" /></Link>
            </div>

            {pending.length === 0 ? (
              <div className="flex items-center gap-4 rounded-3xl border border-border bg-card p-5">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-green-soft"><CheckCheck className="h-6 w-6 text-green-600" /></span>
                <div>
                  <div className="font-extrabold">Aucune demande en attente</div>
                  <div className="text-sm text-muted-foreground">Les nouvelles réservations à accepter apparaîtront ici.</div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {pending.slice(0, 5).map((b) => (
                  <div key={b.id} className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-4 sm:flex-row sm:items-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={resolveMediaUrl(b.image)} alt="" className="h-20 w-full rounded-2xl object-cover sm:w-24" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Avatar name={b.client.name} src={b.client.avatar} size={26} />
                        <span className="truncate font-extrabold">{b.client.name}</span>
                      </div>
                      <div className="mt-1 truncate text-sm text-foreground/75">{b.title}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 text-[13px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{[day(b.start), b.kind === 'listing' ? day(b.end) : ''].filter(Boolean).join(' → ')}</span>
                        <span>{b.guests} voyageur{b.guests > 1 ? 's' : ''}</span>
                        <span className="font-bold text-foreground">{money(b.price)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {confirmRefuse === b.id ? (
                        <>
                          <span className="text-sm font-semibold">Refuser ?</span>
                          <button disabled={busy[b.id]} onClick={() => setStatus(b, 'cancelled')} className="h-11 rounded-xl bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50">Oui, refuser</button>
                          <button onClick={() => setConfirmRefuse(null)} className="h-11 rounded-xl border border-border px-3 text-sm font-bold hover:bg-secondary">Non</button>
                        </>
                      ) : (
                        <>
                          <Link href={`${base}/messages${b.client.id ? `?with=${b.client.id}` : ''}`} title="Écrire au client" className="flex h-11 w-11 items-center justify-center rounded-xl border border-border hover:bg-secondary">
                            <MessageSquare className="h-[18px] w-[18px]" />
                          </Link>
                          <button disabled={busy[b.id]} onClick={() => setConfirmRefuse(b.id)} className="h-11 rounded-xl border-[1.5px] border-ink px-4 text-sm font-bold hover:bg-secondary disabled:opacity-50">
                            <X className="mr-1 inline h-4 w-4" />Refuser
                          </button>
                          <button disabled={busy[b.id]} onClick={() => setStatus(b, 'confirmed')} className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-coral px-5 text-sm font-bold text-white hover:bg-coral-dark disabled:opacity-50">
                            {busy[b.id] ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}Accepter
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Offers */}
          {offers.length > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xl font-extrabold">{role === 'host' ? 'Vos logements' : 'Vos offres'}</h2>
                <Link href={role === 'host' ? '/host/listings' : '/provider/services'} className="flex items-center gap-1 text-sm font-bold hover:underline">Gérer <ArrowRight className="h-4 w-4" /></Link>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {offers.slice(0, 4).map((o) => (
                  <div key={o.id} className="overflow-hidden rounded-3xl border border-border bg-card">
                    <div className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={resolveMediaUrl(o.image)} alt="" className="h-36 w-full object-cover" />
                      <span className={cn('absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-extrabold', o.status === 'active' ? 'bg-white text-green-700' : 'bg-white text-amber-700')}>
                        {o.status === 'active' ? '● En ligne' : '● Brouillon'}
                      </span>
                    </div>
                    <div className="p-4">
                      <div className="truncate font-extrabold">{o.title}</div>
                      <div className="mt-1 flex items-center gap-3 text-sm text-muted-foreground">
                        <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-ink text-ink" />{o.rating ? Number(o.rating).toFixed(1) : 'Nouveau'}</span>
                        {o.bookings !== undefined && <span>{o.bookings} réservation{o.bookings > 1 ? 's' : ''}</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* ── Right column ── */}
        <div className="min-w-0 space-y-6">
          <section className="rounded-3xl border border-border bg-card p-5">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Prochaines arrivées</h2>
              <Link href={`${base}/calendar`} className="text-sm font-bold hover:underline">Calendrier</Link>
            </div>
            {upcoming.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">Aucune arrivée confirmée pour le moment.</p>
            ) : (
              <div className="divide-y divide-border">
                {upcoming.map((b) => (
                  <div key={b.id} className="flex items-center gap-3 py-3">
                    <div className="flex h-14 w-12 flex-col items-center justify-center rounded-xl bg-sand">
                      <span className="text-lg font-extrabold leading-5">{b.start?.getDate()}</span>
                      <span className="text-[11px] font-bold uppercase text-coral-dark">{b.start?.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-extrabold">{b.client.name}</div>
                      <div className="truncate text-xs text-muted-foreground">{b.title}</div>
                    </div>
                    <span className="text-sm font-extrabold">{money(b.price)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-lg font-extrabold">Vos outils</h2>
            <div className="grid grid-cols-2 gap-3">
              {tools.map((t) => (
                <Link key={t.href} href={t.href} className="flex flex-col items-start gap-3 rounded-3xl border border-border bg-card p-4 transition hover:-translate-y-0.5 hover:shadow-md">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl" style={{ backgroundColor: `${t.tint}1A` }}>
                    <t.icon className="h-5 w-5" style={{ color: t.tint }} />
                  </span>
                  <span className="text-sm font-bold">{t.label}</span>
                </Link>
              ))}
            </div>
          </section>

          <Link href={`${base}/messages`} className="flex items-center gap-4 rounded-3xl bg-coral-soft p-5 transition hover:shadow-md">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white"><MessageSquare className="h-6 w-6 text-coral" /></span>
            <span className="flex-1">
              <span className="block font-extrabold text-coral-dark">Messages</span>
              <span className="block text-sm text-coral-dark/80">Répondez vite : cela compte pour vos clients.</span>
            </span>
            <ArrowRight className="h-5 w-5 text-coral-dark" />
          </Link>
        </div>
      </div>
    </div>
  );
}
