'use client';

import { useEffect, useMemo, useState } from 'react';
import { BedDouble, CalendarClock, CheckCircle2, Hourglass, RefreshCw, Star, Trophy, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fetchHostDashboard } from '@/services/hostService';
import { fetchProviderDashboard } from '@/services/providerService';
import { Booking, money } from './ProDashboard';
import { KIND_LABEL, earns, monthName, startOfDay, useProBookings } from './proData';
import { CONFIG, fetchAll, toOffer, type Offer, type OfferKind } from './ProOffers';
import type { ProRole } from './ProShell';

type Period = 3 | 6 | 12;
const DAY = 86400000;
const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

/** Nights of a stay that fall inside [from, to). */
function nightsIn(b: Booking, from: number, to: number) {
  if (b.kind !== 'listing' || !b.start || !b.end) return 0;
  const a = Math.max(startOfDay(b.start).getTime(), from);
  const z = Math.min(startOfDay(b.end).getTime(), to);
  return z > a ? Math.round((z - a) / DAY) : 0;
}

function Bars({
  rows,
  format,
  label,
}: {
  rows: { key: string; label: string; value: number; detail?: string; muted?: boolean }[];
  format: (v: number) => string;
  label: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="relative h-52" role="img" aria-label={label}>
      <div className="absolute inset-x-0 bottom-6 h-px bg-border" />
      <div className="flex h-full items-end gap-[2px] pb-6">
        {rows.map((r, i) => (
          <div
            key={r.key}
            className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            tabIndex={0}
            aria-label={`${r.label} : ${format(r.value)}`}
          >
            {/* value at the tip of the bar: the axis needs no grid */}
            {r.value > 0 && <span className="mb-1 text-[11px] font-bold text-foreground/70">{format(r.value)}</span>}
            <div
              className={cn('w-full max-w-[24px] rounded-t-[4px]', r.muted ? 'bg-ink/25' : 'bg-ink', hover !== null && hover !== i && 'opacity-50')}
              style={{ height: `${(r.value / max) * 78}%`, minHeight: r.value ? 3 : 0 }}
            />
            <span className="absolute -bottom-0 translate-y-full truncate pt-1 text-[11px] font-semibold capitalize text-muted-foreground">{r.label}</span>
            {hover === i && r.detail && (
              <div className={cn('pointer-events-none absolute bottom-full z-10 mb-1 w-44 rounded-2xl bg-ink p-3 text-xs text-white shadow-xl', i < rows.length / 2 ? 'start-0' : 'end-0')}>
                <p className="font-extrabold capitalize">{r.label}</p>
                <p className="mt-1 text-white/80">{r.detail}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Statistics page of the host and provider spaces: how the offers perform. */
export function ProAnalytics({ role }: { role: ProRole }) {
  const { bookings, loading, error, reload } = useProBookings();
  const [offers, setOffers] = useState<(Offer & { kind: OfferKind })[]>([]);
  const [rating, setRating] = useState<{ average: number; reviews: number } | null>(null);
  const [period, setPeriod] = useState<Period>(6);

  useEffect(() => {
    const kinds: OfferKind[] = role === 'host' ? ['listing'] : ['service', 'experience'];
    Promise.allSettled(kinds.map((k) => fetchAll(CONFIG[k].endpoint).then((rows) => rows.map((o) => ({ ...toOffer(k, o), kind: k })))))
      .then((res) => setOffers(res.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))));
    (role === 'host' ? fetchHostDashboard() : fetchProviderDashboard())
      .then((d: any) => {
        const a = d?.analytics || d?.data?.analytics || {};
        setRating({ average: Number(a.averageRating) || 0, reviews: Number(a.totalReviews) || 0 });
      })
      .catch(() => setRating(null));
  }, [role]);

  const s = useMemo(() => {
    const today = startOfDay(new Date()).getTime();
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth() - (period - 1), 1);
    const inPeriod = bookings.filter((b) => b.createdAt >= from);
    const live = inPeriod.filter(earns);
    const decided = inPeriod.filter((b) => b.status !== 'pending');
    const confirmed = decided.filter((b) => b.status === 'confirmed' || b.status === 'completed');

    const leads = live.filter((b) => b.start).map((b) => Math.max(0, ((b.start as Date).getTime() - b.createdAt.getTime()) / DAY));
    const stays = live.filter((b) => b.kind === 'listing' && b.start && b.end);
    const stayNights = stays.map((b) => Math.max(1, Math.round(((b.end as Date).getTime() - (b.start as Date).getTime()) / DAY)));

    const clientCounts = new Map<string, number>();
    for (const b of bookings.filter(earns)) clientCounts.set(b.client.id || b.client.name, (clientCounts.get(b.client.id || b.client.name) || 0) + 1);
    const returning = Array.from(clientCounts.values()).filter((n) => n >= 2).length;

    const months = Array.from({ length: period }, (_, i) => {
      const m = new Date(now.getFullYear(), now.getMonth() - (period - 1 - i), 1);
      const next = new Date(m.getFullYear(), m.getMonth() + 1, 1);
      const rows = bookings.filter((b) => b.createdAt >= m && b.createdAt < next);
      const ok = rows.filter(earns);
      return {
        key: m.toISOString(),
        label: monthName(m, true),
        value: ok.length,
        detail: `${ok.length} réservation${ok.length > 1 ? 's' : ''} · ${money(ok.reduce((a, b) => a + b.price, 0))}${rows.length - ok.length ? ` · ${rows.length - ok.length} annulée${rows.length - ok.length > 1 ? 's' : ''}` : ''}`,
      };
    });

    const weekdays = WEEKDAYS.map((label, i) => {
      const n = live.filter((b) => b.start && (b.start.getDay() + 6) % 7 === i).length;
      return { key: label, label, value: n, detail: `${n} arrivée${n > 1 ? 's' : ''} un ${label.toLowerCase()}.`, muted: i < 4 };
    });

    const perOffer = offers
      .map((o) => {
        const rows = bookings.filter((b) => b.offerId === o.id);
        const ok = rows.filter(earns);
        const okPeriod = ok.filter((b) => b.createdAt >= from);
        const past90 = ok.reduce((a, b) => a + nightsIn(b, today - 90 * DAY, today), 0);
        const next30 = ok.reduce((a, b) => a + nightsIn(b, today, today + 30 * DAY), 0);
        return {
          ...o,
          bookings: okPeriod.length,
          revenue: okPeriod.reduce((a, b) => a + b.price, 0),
          occupancyPast: o.kind === 'listing' ? past90 / 90 : null,
          occupancyNext: o.kind === 'listing' ? next30 / 30 : null,
          cancelled: rows.filter((b) => !earns(b) && b.createdAt >= from).length,
        };
      })
      .sort((a, b) => b.revenue - a.revenue);

    const listings = perOffer.filter((o) => o.kind === 'listing' && o.bucket === 'published');
    const occ = (key: 'occupancyPast' | 'occupancyNext') =>
      listings.length ? listings.reduce((a, o) => a + (o[key] || 0), 0) / listings.length : null;

    return {
      count: live.length,
      confirmRate: decided.length ? (confirmed.length / decided.length) * 100 : null,
      pending: inPeriod.filter((b) => b.status === 'pending').length,
      lead: leads.length ? leads.reduce((a, v) => a + v, 0) / leads.length : null,
      stay: stayNights.length ? stayNights.reduce((a, v) => a + v, 0) / stayNights.length : null,
      returning,
      clients: clientCounts.size,
      months,
      weekdays,
      perOffer,
      occPast: occ('occupancyPast'),
      occNext: occ('occupancyNext'),
    };
  }, [bookings, offers, period]);

  const pct = (v: number | null) => (v === null ? '–' : `${Math.round(v * 100)} %`);
  const best = s.perOffer.find((o) => o.revenue > 0);

  if (error) {
    return (
      <div className="mx-auto max-w-6xl rounded-3xl border border-border bg-card p-10 text-center">
        <p className="text-lg font-extrabold">Les statistiques n'ont pas pu être chargées</p>
        <p className="mt-1 text-sm text-muted-foreground">{error}</p>
        <button onClick={reload} className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-bold text-white hover:bg-ink/85">
          <RefreshCw className="h-4 w-4" /> Réessayer
        </button>
      </div>
    );
  }

  const tiles = [
    role === 'host'
      ? { label: 'Occupation (90 derniers jours)', value: pct(s.occPast), icon: BedDouble, tint: '#2563EB', hint: 'Nuits réservées sur les logements en ligne' }
      : { label: 'Réservations', value: String(s.count), icon: CalendarClock, tint: '#2563EB' },
    { label: 'Demandes confirmées', value: s.confirmRate === null ? '–' : `${Math.round(s.confirmRate)} %`, icon: CheckCircle2, tint: '#12A150', hint: 'Part des demandes traitées qui ont été confirmées' },
    { label: 'Réservé en moyenne', value: s.lead === null ? '–' : `${Math.round(s.lead)} j avant`, icon: Hourglass, tint: '#B45309' },
    { label: 'Note moyenne', value: rating?.average && rating.reviews ? `${rating.average.toFixed(1).replace('.', ',')} (${rating.reviews} avis)` : 'Pas encore d’avis', icon: Star, tint: '#FF385C' },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold md:text-[34px]">Statistiques</h1>
          <p className="mt-1 text-muted-foreground">Comment vos offres se comportent : occupation, demandes, clients.</p>
        </div>
        <div className="flex rounded-full border border-border bg-card p-1" role="group" aria-label="Période">
          {([3, 6, 12] as Period[]).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              aria-pressed={period === p}
              className={cn('h-9 rounded-full px-4 text-sm font-bold transition-colors', period === p ? 'bg-ink text-white' : 'text-foreground/70 hover:text-foreground')}
            >
              {p} mois
            </button>
          ))}
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(({ label, value, icon: Icon, tint, hint }) => (
          <div key={label} className="min-w-0 rounded-3xl border border-border bg-card p-4" title={hint}>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ backgroundColor: `${tint}18` }}>
              <Icon className="h-5 w-5" style={{ color: tint }} />
            </span>
            <span className="mt-3 block truncate text-xl font-extrabold md:text-2xl">{loading ? '–' : value}</span>
            <span className="block text-sm font-semibold text-muted-foreground">{label}</span>
          </div>
        ))}
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="min-w-0 rounded-3xl border border-border bg-card p-5 lg:col-span-2">
          <h2 className="text-lg font-extrabold">Réservations par mois</h2>
          <p className="mb-4 text-sm text-muted-foreground">Hors annulations, à la date de réservation.</p>
          <Bars rows={s.months} format={(v) => String(v)} label="Réservations par mois" />
        </section>

        <section className="min-w-0 rounded-3xl bg-ink p-5 text-white">
          <h2 className="text-lg font-extrabold">En bref</h2>
          <dl className="mt-4 space-y-4">
            {role === 'host' && (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-sm font-semibold text-white/60">Occupation des 30 prochains jours</dt>
                <dd className="text-xl font-extrabold">{pct(s.occNext)}</dd>
              </div>
            )}
            {s.stay !== null && (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-sm font-semibold text-white/60">Durée moyenne d'un séjour</dt>
                <dd className="text-xl font-extrabold">{s.stay.toFixed(1).replace('.', ',')} nuits</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-sm font-semibold text-white/60">Clients revenus au moins 2 fois</dt>
              <dd className="text-xl font-extrabold">
                {s.returning} / {s.clients}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-sm font-semibold text-white/60">Demandes en attente</dt>
              <dd className="text-xl font-extrabold">{s.pending}</dd>
            </div>
          </dl>
          {best && (
            <div className="mt-6 rounded-2xl bg-white/10 p-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-coral">
                <Trophy className="h-3.5 w-3.5" /> Offre la plus rentable
              </p>
              <p className="mt-1 line-clamp-2 font-extrabold">{best.title}</p>
              <p className="text-sm text-white/70">
                {money(best.revenue)} · {best.bookings} réservation{best.bookings > 1 ? 's' : ''}
              </p>
            </div>
          )}
        </section>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="min-w-0 rounded-3xl border border-border bg-card p-5">
          <h2 className="text-lg font-extrabold">Jours d'arrivée</h2>
          <p className="mb-4 text-sm text-muted-foreground">Le week-end (ven. – dim.) en plus foncé.</p>
          <Bars rows={s.weekdays} format={(v) => String(v)} label="Arrivées par jour de la semaine" />
        </section>

        <section className="min-w-0 rounded-3xl border border-border bg-card p-5 lg:col-span-2">
          <h2 className="mb-3 text-lg font-extrabold">Performance par offre</h2>
          {s.perOffer.length === 0 ? (
            <p className="rounded-2xl bg-sand p-5 text-center text-sm font-medium text-muted-foreground">{loading ? 'Chargement…' : 'Aucune offre pour le moment.'}</p>
          ) : (
            <div className="-mx-5 overflow-x-auto px-5">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-border text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    <th className="py-2 text-start">Offre</th>
                    <th className="py-2 text-end">Réserv.</th>
                    {role === 'host' && <th className="py-2 text-end">Occup. 90 j</th>}
                    {role === 'host' && <th className="py-2 text-end">30 j à venir</th>}
                    <th className="py-2 text-end">Annul.</th>
                    <th className="py-2 text-end">Note</th>
                    <th className="py-2 text-end">Revenus</th>
                  </tr>
                </thead>
                <tbody>
                  {s.perOffer.map((o) => (
                    <tr key={o.id} className="border-b border-border/60 last:border-0">
                      <td className="max-w-[220px] py-3">
                        <p className="truncate font-bold">{o.title}</p>
                        <p className="text-xs font-medium text-muted-foreground">
                          {KIND_LABEL[o.kind === 'listing' ? 'listing' : o.kind]}
                          {o.bucket !== 'published' && ' · hors ligne'}
                        </p>
                      </td>
                      <td className="py-3 text-end font-semibold">{o.bookings}</td>
                      {role === 'host' && <td className="py-3 text-end font-semibold">{pct(o.occupancyPast)}</td>}
                      {role === 'host' && <td className="py-3 text-end font-semibold">{pct(o.occupancyNext)}</td>}
                      <td className="py-3 text-end font-semibold">{o.cancelled}</td>
                      <td className="py-3 text-end font-semibold">{o.rating ? o.rating.toFixed(1) : '–'}</td>
                      <td className="py-3 text-end font-extrabold">{money(o.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Users className="h-3.5 w-3.5" /> Réservations, annulations et revenus sur les {period} derniers mois.
          </p>
        </section>
      </div>
    </div>
  );
}
