'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { BedDouble, CalendarCheck, ChevronLeft, ChevronRight, Hourglass, LogIn, LogOut, MessageCircle, RefreshCw, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Avatar, Booking, day, money } from './ProDashboard';
import { KIND_LABEL, dayKey, earns, monthName, offerColors, startOfDay, useProBookings } from './proData';
import type { ProRole } from './ProShell';

const WEEK = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const DAY_MS = 86400000;

/** The days a booking occupies: the nights of a stay (not the departure day), or the day of an activity. */
function occupiedDays(b: Booking): Date[] {
  if (!b.start) return [];
  const first = startOfDay(b.start);
  if (b.kind !== 'listing' || !b.end) return [first];
  const last = startOfDay(b.end);
  const days: Date[] = [];
  for (let t = first.getTime(); t < last.getTime() && days.length < 120; t += DAY_MS) days.push(new Date(t));
  return days.length ? days : [first];
}

/** Monday-first grid of the month, padded with the neighbouring days. */
function monthGrid(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Math.ceil((offset + daysInMonth) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
}

const firstName = (name: string) => name.split(' ')[0] || name;

/** Calendar of the host and provider spaces: who is where, day by day. */
export function ProCalendar({ role }: { role: ProRole }) {
  const base = role === 'host' ? '/host' : '/provider';
  const { bookings, loading, error, reload } = useProBookings();
  const today = startOfDay(new Date());
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState<Date>(today);
  const [offer, setOffer] = useState('all');

  // Colours follow the offer over every booking, so a filter never repaints the others.
  const colors = useMemo(() => offerColors(bookings), [bookings]);
  const live = useMemo(() => bookings.filter(earns).filter((b) => offer === 'all' || b.title === offer), [bookings, offer]);
  const offers = useMemo(() => Array.from(colors.keys()), [colors]);

  const byDay = useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const b of live) {
      for (const d of occupiedDays(b)) {
        const k = dayKey(d);
        map.set(k, [...(map.get(k) || []), b]);
      }
    }
    return map;
  }, [live]);

  const grid = useMemo(() => monthGrid(month), [month]);

  const stats = useMemo(() => {
    const monthStart = new Date(month.getFullYear(), month.getMonth(), 1).getTime();
    const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 1).getTime();
    let nights = 0;
    let activities = 0;
    const inMonth = new Set<string>();
    for (const b of live) {
      for (const d of occupiedDays(b)) {
        if (d.getTime() >= monthStart && d.getTime() < monthEnd) {
          inMonth.add(b.id);
          if (b.kind === 'listing') nights += 1;
          else activities += 1;
        }
      }
    }
    const weekEnd = today.getTime() + 7 * DAY_MS;
    const arrivals = live.filter((b) => b.start && b.start.getTime() >= today.getTime() && b.start.getTime() < weekEnd).length;
    return { count: inMonth.size, nights, activities, arrivals, pending: live.filter((b) => b.status === 'pending').length };
  }, [live, month, today]);

  const agenda = useMemo(() => {
    const k = dayKey(selected);
    const sameDay = (d?: Date) => !!d && dayKey(d) === k;
    const stays = live.filter((b) => b.kind === 'listing');
    return {
      arrivals: stays.filter((b) => sameDay(b.start)),
      departures: stays.filter((b) => sameDay(b.end)),
      staying: stays.filter((b) => b.start && b.end && startOfDay(b.start) < selected && startOfDay(b.end) > selected),
      activities: live.filter((b) => b.kind !== 'listing' && sameDay(b.start)),
    };
  }, [live, selected]);

  const move = (delta: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));
  const goToday = () => {
    setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelected(today);
  };

  const showNights = role === 'host' || bookings.some((b) => b.kind === 'listing');
  const tiles = [
    { label: 'Réservations ce mois', value: stats.count, icon: CalendarCheck, tint: '#12A150' },
    showNights
      ? { label: 'Nuits réservées', value: stats.nights, icon: BedDouble, tint: '#2563EB' }
      : { label: 'Activités ce mois', value: stats.activities, icon: Sparkles, tint: '#2563EB' },
    { label: 'Arrivées sous 7 jours', value: stats.arrivals, icon: LogIn, tint: '#7C3AED' },
    { label: 'Demandes à traiter', value: stats.pending, icon: Hourglass, tint: '#B45309', href: `${base}/bookings` },
  ];

  const agendaGroups: { key: keyof typeof agenda; label: string; icon: typeof LogIn }[] = [
    { key: 'arrivals', label: 'Arrivées', icon: LogIn },
    { key: 'departures', label: 'Départs', icon: LogOut },
    { key: 'staying', label: 'Séjours en cours', icon: BedDouble },
    { key: 'activities', label: 'Expériences et services', icon: Sparkles },
  ];
  const agendaEmpty = agendaGroups.every((g) => agenda[g.key].length === 0);
  const selectedLabel = selected.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold md:text-[34px]">Calendrier</h1>
          <p className="mt-1 text-muted-foreground">Qui arrive, qui part, et ce qui est prévu chaque jour.</p>
        </div>
        {offers.length > 1 && (
          <select
            value={offer}
            onChange={(e) => setOffer(e.target.value)}
            aria-label="Offre"
            className="h-11 max-w-full rounded-full border border-border bg-card px-4 text-sm font-semibold"
          >
            <option value="all">Toutes les offres</option>
            {offers.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(({ label, value, icon: Icon, tint, href }) => {
          const body = (
            <>
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ backgroundColor: `${tint}18` }}>
                <Icon className="h-5 w-5" style={{ color: tint }} />
              </span>
              <span className="mt-3 block text-2xl font-extrabold">{loading ? '–' : value}</span>
              <span className="block text-sm font-semibold text-muted-foreground">{label}</span>
            </>
          );
          return href ? (
            <Link key={label} href={href} className="rounded-3xl border border-border bg-card p-4 transition hover:-translate-y-0.5 hover:shadow-md">
              {body}
            </Link>
          ) : (
            <div key={label} className="rounded-3xl border border-border bg-card p-4">
              {body}
            </div>
          );
        })}
      </div>

      {error ? (
        <div className="rounded-3xl border border-border bg-card p-10 text-center">
          <p className="text-lg font-extrabold">Le calendrier n'a pas pu être chargé</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          <button onClick={reload} className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-bold text-white hover:bg-ink/85">
            <RefreshCw className="h-4 w-4" /> Réessayer
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* ── Month ── */}
          <section className="min-w-0 rounded-3xl border border-border bg-card p-4 md:p-5 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="whitespace-nowrap text-lg font-extrabold capitalize md:text-xl">{monthName(month)}</h2>
              <div className="flex items-center gap-1">
                <button onClick={goToday} className="h-9 rounded-full border border-border px-3 text-sm font-bold hover:border-ink md:px-4">
                  Aujourd'hui
                </button>
                <button onClick={() => move(-1)} aria-label="Mois précédent" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-secondary">
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button onClick={() => move(1)} aria-label="Mois suivant" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-secondary">
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold uppercase tracking-wide text-muted-foreground">
              {WEEK.map((w) => (
                <div key={w} className="pb-2">
                  {w}
                </div>
              ))}
            </div>
            <div className={cn('grid grid-cols-7 gap-1', loading && 'animate-pulse')}>
              {grid.map((d) => {
                const k = dayKey(d);
                const items = byDay.get(k) || [];
                const outside = d.getMonth() !== month.getMonth();
                const isToday = k === dayKey(today);
                const isSelected = k === dayKey(selected);
                return (
                  <button
                    key={k}
                    onClick={() => setSelected(d)}
                    aria-pressed={isSelected}
                    aria-label={`${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}, ${items.length} réservation${items.length > 1 ? 's' : ''}`}
                    className={cn(
                      'flex min-h-[64px] min-w-0 flex-col gap-1 rounded-2xl border p-1.5 text-start transition md:min-h-[96px]',
                      isSelected ? 'border-ink bg-sand' : 'border-transparent hover:bg-sand',
                      outside && 'opacity-40',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold',
                        isToday && 'bg-coral text-white',
                      )}
                    >
                      {d.getDate()}
                    </span>
                    {/* Phones: one dot per booking. Larger screens: the guest's first name. */}
                    <span className="flex flex-wrap gap-0.5 md:hidden">
                      {items.slice(0, 4).map((b) => (
                        <span key={b.id} className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: colors.get(b.title) }} />
                      ))}
                    </span>
                    <span className="hidden w-full flex-col gap-0.5 md:flex">
                      {items.slice(0, 2).map((b) => (
                        <span
                          key={b.id}
                          title={`${b.title} · ${b.client.name}${b.status === 'pending' ? ' (à traiter)' : ''}`}
                          className={cn(
                            'flex min-w-0 items-center gap-1 rounded-md px-1 py-0.5 text-[11px] font-semibold leading-tight',
                            b.status === 'pending' ? 'border border-dashed border-amber-500 bg-amber-50' : 'bg-secondary',
                          )}
                        >
                          <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ backgroundColor: colors.get(b.title) }} />
                          <span className="truncate">{firstName(b.client.name)}</span>
                        </span>
                      ))}
                      {items.length > 2 && <span className="px-1 text-[11px] font-bold text-muted-foreground">+{items.length - 2}</span>}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Legend: colour is never the only cue (names and the day panel carry it too). */}
            {offers.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-border pt-4 text-xs font-semibold text-foreground/80">
                {offers.map((o) => (
                  <span key={o} className="inline-flex min-w-0 items-center gap-1.5">
                    <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ backgroundColor: colors.get(o) }} />
                    <span className="max-w-[16rem] truncate">{o}</span>
                  </span>
                ))}
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-4 rounded border border-dashed border-amber-500 bg-amber-50" />
                  À traiter
                </span>
              </div>
            )}
          </section>

          {/* ── Selected day ── */}
          <aside className="min-w-0 rounded-3xl border border-border bg-card p-5 lg:self-start">
            <p className="text-sm font-semibold text-muted-foreground">{dayKey(selected) === dayKey(today) ? "Aujourd'hui" : 'Jour choisi'}</p>
            <h2 className="text-xl font-extrabold first-letter:uppercase">{selectedLabel}</h2>

            {agendaEmpty ? (
              <p className="mt-6 rounded-2xl bg-sand p-5 text-center text-sm font-medium text-muted-foreground">Rien de prévu ce jour-là.</p>
            ) : (
              <div className="mt-4 space-y-5">
                {agendaGroups.map(({ key, label, icon: Icon }) =>
                  agenda[key].length ? (
                    <div key={key}>
                      <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                        <Icon className="h-3.5 w-3.5" /> {label}
                      </p>
                      <ul className="space-y-2">
                        {agenda[key].map((b) => (
                          <li key={b.id} className="flex items-center gap-3 rounded-2xl border border-border p-3">
                            <Avatar name={b.client.name} src={b.client.avatar} size={36} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-bold">{b.client.name}</p>
                              <p className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
                                <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ backgroundColor: colors.get(b.title) }} />
                                <span className="truncate">{b.title}</span>
                              </p>
                              <p className="mt-0.5 text-xs font-semibold text-foreground/70">
                                {b.kind === 'listing' ? `${day(b.start)} → ${day(b.end)}` : `${KIND_LABEL[b.kind]} · ${b.start?.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`}
                                {' · '}
                                {money(b.price)}
                                {b.status === 'pending' && <span className="ms-1.5 whitespace-nowrap rounded-full bg-amber-50 px-1.5 text-amber-800">à traiter</span>}
                              </p>
                            </div>
                            {b.client.id && (
                              <Link
                                href={`${base}/messages?with=${b.client.id}`}
                                aria-label={`Écrire à ${b.client.name}`}
                                className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-border hover:border-ink"
                              >
                                <MessageCircle className="h-4 w-4" />
                              </Link>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null,
                )}
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
