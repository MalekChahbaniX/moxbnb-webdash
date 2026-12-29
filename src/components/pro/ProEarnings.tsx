'use client';

import { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Download, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Booking, day, money } from './ProDashboard';
import { KIND_LABEL, earns, monthName, useProBookings } from './proData';
import type { ProRole } from './ProShell';

type Period = 1 | 3 | 6 | 12;
const PERIODS: { value: Period; label: string }[] = [
  { value: 1, label: 'Ce mois' },
  { value: 3, label: '3 mois' },
  { value: 6, label: '6 mois' },
  { value: 12, label: '12 mois' },
];

const STATUS_LABEL: Record<string, string> = {
  pending: 'À traiter',
  confirmed: 'Confirmée',
  completed: 'Terminée',
  cancelled: 'Annulée',
  refunded: 'Remboursée',
};

/** Revenue is counted on the booking date, as on the dashboard and in the API. */
const when = (b: Booking) => b.createdAt;

const pct = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n)} %`;

/** Clean axis steps: 0, 1 000, 2 000… */
function niceMax(v: number) {
  if (v <= 0) return 100;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

const compact = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)} k` : Math.round(n).toLocaleString('fr-FR'));

function exportCsv(rows: Booking[], label: string) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [
    ['Date de réservation', 'Offre', 'Type', 'Client', 'Début', 'Fin', 'Personnes', 'Statut', 'Paiement', 'Montant (TND)'].map(esc).join(';'),
    ...rows.map((b) =>
      [
        b.createdAt.toLocaleDateString('fr-FR'),
        b.title,
        KIND_LABEL[b.kind],
        b.client.name,
        b.start ? b.start.toLocaleDateString('fr-FR') : '',
        b.end ? b.end.toLocaleDateString('fr-FR') : '',
        b.guests,
        STATUS_LABEL[b.status] || b.status,
        b.paid ? 'Payé' : 'À venir',
        b.price,
      ]
        .map(esc)
        .join(';'),
    ),
  ];
  // BOM so that Excel opens the accents correctly.
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `moxbnb-revenus-${label}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Revenue page of the host and provider spaces. */
export function ProEarnings({ role }: { role: ProRole }) {
  const { bookings, loading, error, reload } = useProBookings();
  const [period, setPeriod] = useState<Period>(6);
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const data = useMemo(() => {
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth() - (period - 1), 1);
    const prevFrom = new Date(from.getFullYear(), from.getMonth() - period, 1);
    const inRange = (b: Booking, a: Date, z: Date) => when(b) >= a && when(b) < z;
    const all = bookings.filter((b) => inRange(b, from, new Date(now.getFullYear(), now.getMonth() + 1, 1)));
    const current = all.filter(earns);
    const previous = bookings.filter(earns).filter((b) => inRange(b, prevFrom, from));
    const sum = (rows: Booking[]) => rows.reduce((s, b) => s + b.price, 0);

    const total = sum(current);
    const prevTotal = sum(previous);
    const months = Array.from({ length: Math.max(period, 6) }, (_, i) => {
      const m = new Date(now.getFullYear(), now.getMonth() - (Math.max(period, 6) - 1 - i), 1);
      const next = new Date(m.getFullYear(), m.getMonth() + 1, 1);
      const rows = bookings.filter(earns).filter((b) => inRange(b, m, next));
      return {
        date: m,
        total: sum(rows),
        done: sum(rows.filter((b) => b.status === 'completed')),
        confirmed: sum(rows.filter((b) => b.status === 'confirmed')),
        pending: sum(rows.filter((b) => b.status === 'pending')),
        count: rows.length,
      };
    });

    const offerMap = new Map<string, { title: string; kind: Booking['kind']; total: number; count: number }>();
    for (const b of current) {
      const o = offerMap.get(b.title) || { title: b.title, kind: b.kind, total: 0, count: 0 };
      o.total += b.price;
      o.count += 1;
      offerMap.set(b.title, o);
    }
    const stays = current.filter((b) => b.kind === 'listing' && b.start && b.end);
    const nights = stays.reduce((s, b) => s + Math.max(1, Math.round(((b.end as Date).getTime() - (b.start as Date).getTime()) / 86400000)), 0);
    const cancelled = all.filter((b) => !earns(b)).length;

    return {
      from,
      total,
      delta: prevTotal > 0 ? ((total - prevTotal) / prevTotal) * 100 : null,
      done: sum(current.filter((b) => b.status === 'completed')),
      confirmed: sum(current.filter((b) => b.status === 'confirmed')),
      pending: sum(current.filter((b) => b.status === 'pending')),
      count: current.length,
      average: current.length ? total / current.length : 0,
      nightly: nights ? sum(stays) / nights : 0,
      nights,
      cancelRate: all.length ? (cancelled / all.length) * 100 : 0,
      months,
      offers: Array.from(offerMap.values()).sort((a, b) => b.total - a.total),
      recent: [...all].sort((a, b) => when(b).getTime() - when(a).getTime()),
    };
  }, [bookings, period]);

  const max = niceMax(Math.max(...data.months.map((m) => m.total)));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const periodLabel = period === 1 ? 'ce mois-ci' : `depuis ${monthName(data.from, true)} ${data.from.getFullYear()}`;
  const showNightly = data.nights > 0;

  if (error) {
    return (
      <div className="mx-auto max-w-6xl rounded-3xl border border-border bg-card p-10 text-center">
        <p className="text-lg font-extrabold">Les revenus n'ont pas pu être chargés</p>
        <p className="mt-1 text-sm text-muted-foreground">{error}</p>
        <button onClick={reload} className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-bold text-white hover:bg-ink/85">
          <RefreshCw className="h-4 w-4" /> Réessayer
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold md:text-[34px]">Revenus</h1>
          <p className="mt-1 text-muted-foreground">
            {role === 'host' ? 'Ce que rapportent vos logements.' : 'Ce que rapportent vos expériences et services.'} Montants comptés à la date de réservation.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-border bg-card p-1" role="group" aria-label="Période">
            {PERIODS.map((p) => (
              <button
                key={p.value}
                onClick={() => setPeriod(p.value)}
                aria-pressed={period === p.value}
                className={cn('h-9 rounded-full px-4 text-sm font-bold transition-colors', period === p.value ? 'bg-ink text-white' : 'text-foreground/70 hover:text-foreground')}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => exportCsv(data.recent, `${period}-mois`)}
            disabled={loading || data.recent.length === 0}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-bold hover:border-ink disabled:opacity-40"
          >
            <Download className="h-4 w-4" /> Exporter (CSV)
          </button>
        </div>
      </div>

      {/* ── Headline ── */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="relative overflow-hidden rounded-3xl bg-ink p-6 text-white lg:col-span-2">
          <p className="text-sm font-semibold text-white/60">Revenus {periodLabel}</p>
          <div className="mt-1 flex flex-wrap items-end gap-3">
            <p className="text-4xl font-extrabold tracking-tight md:text-5xl">{loading ? '–' : money(data.total)}</p>
            {!loading && data.delta !== null && (
              <span className={cn('mb-1.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold', data.delta >= 0 ? 'bg-green-soft text-green-800' : 'bg-red-50 text-red-700')}>
                {data.delta >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                {pct(data.delta)} vs période précédente
              </span>
            )}
          </div>
          <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
            {[
              { label: 'Terminées', value: data.done },
              { label: 'Confirmées', value: data.confirmed },
              { label: 'Demandes à traiter', value: data.pending },
            ].map((x) => (
              <div key={x.label} className="flex min-w-0 items-center justify-between gap-3 rounded-2xl bg-white/10 p-3 sm:block">
                <p className="truncate text-xs font-semibold text-white/60">{x.label}</p>
                <p className="truncate whitespace-nowrap text-lg font-extrabold sm:mt-0.5">{loading ? '–' : money(x.value)}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="grid grid-cols-2 gap-3">
          {[
            { label: 'Réservations', value: String(data.count) },
            { label: 'Panier moyen', value: money(data.average) },
            showNightly ? { label: 'Prix moyen / nuit', value: money(data.nightly) } : { label: 'Offres réservées', value: String(data.offers.length) },
            { label: "Taux d'annulation", value: `${Math.round(data.cancelRate)} %` },
          ].map((x) => (
            <div key={x.label} className="min-w-0 rounded-3xl border border-border bg-card p-4">
              <p className="truncate text-xl font-extrabold">{loading ? '–' : x.value}</p>
              <p className="text-sm font-semibold text-muted-foreground">{x.label}</p>
            </div>
          ))}
        </section>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* ── Monthly bars (one series: no legend) ── */}
        <section className="min-w-0 rounded-3xl border border-border bg-card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold">Revenus par mois</h2>
            <button onClick={() => setShowTable((v) => !v)} className="text-sm font-bold text-muted-foreground underline-offset-2 hover:text-ink hover:underline">
              {showTable ? 'Voir le graphique' : 'Voir le tableau'}
            </button>
          </div>

          {showTable ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-start text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 text-start">Mois</th>
                  <th className="py-2 text-end">Réservations</th>
                  <th className="py-2 text-end">Terminées</th>
                  <th className="py-2 text-end">Confirmées</th>
                  <th className="py-2 text-end">À traiter</th>
                  <th className="py-2 text-end">Total</th>
                </tr>
              </thead>
              <tbody>
                {data.months.map((m) => (
                  <tr key={m.date.toISOString()} className="border-b border-border/60 last:border-0">
                    <td className="py-2 font-semibold capitalize">{monthName(m.date)}</td>
                    <td className="py-2 text-end">{m.count}</td>
                    <td className="py-2 text-end">{money(m.done)}</td>
                    <td className="py-2 text-end">{money(m.confirmed)}</td>
                    <td className="py-2 text-end">{money(m.pending)}</td>
                    <td className="py-2 text-end font-extrabold">{money(m.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="relative h-64 ps-12">
              {/* recessive grid with clean ticks */}
              {ticks.map((t) => (
                <div key={t} className="absolute inset-x-0 ps-12" style={{ bottom: `${(t / max) * 100}%` }}>
                  <div className="h-px w-full bg-border" />
                  <span className="absolute start-0 -translate-y-1/2 text-[11px] font-semibold text-muted-foreground">{compact(t)}</span>
                </div>
              ))}
              <div className="relative flex h-full items-end gap-[2px]">
                {data.months.map((m, i) => {
                  const inPeriod = m.date >= data.from;
                  return (
                    <div
                      key={m.date.toISOString()}
                      className="relative flex h-full min-w-0 flex-1 items-end justify-center"
                      onMouseEnter={() => setHover(i)}
                      onMouseLeave={() => setHover(null)}
                      onFocus={() => setHover(i)}
                      onBlur={() => setHover(null)}
                      tabIndex={0}
                      aria-label={`${monthName(m.date)} : ${money(m.total)}`}
                    >
                      <div
                        className={cn('w-full max-w-[24px] rounded-t-[4px] transition-opacity', inPeriod ? 'bg-coral' : 'bg-coral/30', hover !== null && hover !== i && 'opacity-50')}
                        style={{ height: `${(m.total / max) * 100}%`, minHeight: m.total ? 3 : 0 }}
                      />
                      {hover === i && (
                        <div className={cn('pointer-events-none absolute bottom-full z-10 mb-2 w-48 rounded-2xl bg-ink p-3 text-xs text-white shadow-xl', i < data.months.length / 2 ? 'start-0' : 'end-0')}>
                          <p className="font-extrabold capitalize">{monthName(m.date)}</p>
                          <p className="mt-1 text-base font-extrabold">{money(m.total)}</p>
                          <p className="mt-1 text-white/70">{m.count} réservation{m.count > 1 ? 's' : ''}</p>
                          <p className="text-white/70">Terminées : {money(m.done)}</p>
                          <p className="text-white/70">Confirmées : {money(m.confirmed)}</p>
                          <p className="text-white/70">À traiter : {money(m.pending)}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex gap-[2px]">
                {data.months.map((m) => (
                  <span key={m.date.toISOString()} className="min-w-0 flex-1 truncate text-center text-[11px] font-semibold capitalize text-muted-foreground">
                    {monthName(m.date, true)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* ── By offer ── */}
        <section className="min-w-0 rounded-3xl border border-border bg-card p-5">
          <h2 className="mb-4 text-lg font-extrabold">Par offre</h2>
          {data.offers.length === 0 ? (
            <p className="rounded-2xl bg-sand p-5 text-center text-sm font-medium text-muted-foreground">Aucune réservation sur la période.</p>
          ) : (
            <ul className="space-y-4">
              {data.offers.slice(0, 6).map((o) => (
                <li key={o.title}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="min-w-0 truncate text-sm font-bold">{o.title}</p>
                    <p className="flex-shrink-0 text-sm font-extrabold">{money(o.total)}</p>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary">
                    <div className="h-full rounded-full bg-ink" style={{ width: `${data.total ? (o.total / data.total) * 100 : 0}%` }} />
                  </div>
                  <p className="mt-1 text-xs font-medium text-muted-foreground">
                    {KIND_LABEL[o.kind]} · {o.count} réservation{o.count > 1 ? 's' : ''} · {data.total ? Math.round((o.total / data.total) * 100) : 0} %
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* ── Transactions ── */}
      <section className="rounded-3xl border border-border bg-card p-5">
        <h2 className="mb-3 text-lg font-extrabold">Réservations de la période</h2>
        {data.recent.length === 0 ? (
          <p className="rounded-2xl bg-sand p-5 text-center text-sm font-medium text-muted-foreground">Aucune réservation sur la période.</p>
        ) : (
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 text-start">Réservée le</th>
                  <th className="py-2 text-start">Offre</th>
                  <th className="py-2 text-start">Client</th>
                  <th className="py-2 text-start">Statut</th>
                  <th className="py-2 text-end">Montant</th>
                </tr>
              </thead>
              <tbody>
                {data.recent.slice(0, 12).map((b) => (
                  <tr key={b.id} className="border-b border-border/60 last:border-0">
                    <td className="py-3 font-semibold">{day(b.createdAt)}</td>
                    <td className="max-w-[240px] truncate py-3">{b.title}</td>
                    <td className="py-3">{b.client.name}</td>
                    <td className="py-3">
                      <span className="text-xs font-bold text-foreground/70">{STATUS_LABEL[b.status] || b.status}</span>
                      <span className={cn('ms-2 text-xs font-bold', b.paid ? 'text-green-700' : 'text-muted-foreground')}>{b.paid ? '· Payé' : ''}</span>
                    </td>
                    <td className={cn('py-3 text-end font-extrabold', !earns(b) && 'text-muted-foreground line-through')}>{money(b.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.recent.length > 12 && (
              <p className="mt-3 text-xs font-medium text-muted-foreground">
                12 réservations affichées sur {data.recent.length}. L'export CSV les contient toutes.
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
