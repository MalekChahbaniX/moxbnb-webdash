'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BadgePercent, CalendarCheck, Eye, MapPin, Pause, Pencil, Play, Plus, RefreshCw, Search, Star, Trash2, Wallet } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { resolveMediaUrl } from '@/services/hostService';
import { categoryLabel, formatDuration, listingTypeLabel } from '@/lib/offerLabels';
import { cn } from '@/lib/utils';
import { money } from './ProDashboard';
import { earns, useProBookings } from './proData';

export type OfferKind = 'listing' | 'service' | 'experience';
type Bucket = 'published' | 'draft' | 'paused';
type Filter = 'all' | Bucket;

export type Offer = {
  id: string;
  title: string;
  image?: string;
  bucket: Bucket;
  rawStatus: string;
  price: number;
  unit: string;
  label: string;
  place?: string;
  details: string[];
  rating: number;
  reviews: number;
  promo: number;
};

/**
 * Status values of the backend models:
 *  Listing: DRAFT | PUBLISHED | RENTED | SUSPENDED | ARCHIVED
 *  Experience: DRAFT | PUBLISHED | CANCELLED | ARCHIVED
 *  Service: DRAFT | PUBLISHED | UNAVAILABLE | ARCHIVED
 * Pausing uses the same values as the app.
 */
export const CONFIG: Record<
  OfferKind,
  {
    endpoint: string;
    title: string;
    subtitle: string;
    noun: string;
    newHref: string;
    newLabel: string;
    publicPath: string;
    editPath: (id: string) => string;
    unit: string;
  }
> = {
  listing: {
    endpoint: '/listings/my',
    title: 'Mes logements',
    subtitle: 'Vos annonces, leur statut et ce qu’elles rapportent.',
    noun: 'logement',
    newHref: '/host/listings/new',
    newLabel: 'Nouveau logement',
    publicPath: '/properties',
    editPath: (id) => `/host/listings/${id}/edit`,
    unit: 'nuit',
  },
  service: {
    endpoint: '/services/my',
    title: 'Mes services',
    subtitle: 'Vos services, leur statut et ce qu’ils rapportent.',
    noun: 'service',
    newHref: '/provider/services/new',
    newLabel: 'Nouveau service',
    publicPath: '/services',
    editPath: (id) => `/provider/services/${id}/edit`,
    unit: 'prestation',
  },
  experience: {
    endpoint: '/experiences/my',
    title: 'Mes expériences',
    subtitle: 'Vos expériences, leur statut et ce qu’elles rapportent.',
    noun: 'expérience',
    newHref: '/provider/experiences/new',
    newLabel: 'Nouvelle expérience',
    publicPath: '/experiences',
    editPath: (id) => `/provider/experiences/${id}/edit`,
    unit: 'personne',
  },
};

const BUCKET: Record<Bucket, { label: string; cls: string; dot: string }> = {
  published: { label: 'En ligne', cls: 'bg-green-soft text-green-800', dot: 'bg-green-600' },
  draft: { label: 'Brouillon', cls: 'bg-amber-50 text-amber-800', dot: 'bg-amber-500' },
  paused: { label: 'En pause', cls: 'bg-secondary text-foreground/70', dot: 'bg-foreground/40' },
};

const toBucket = (status: string): Bucket => {
  const s = String(status || '').toUpperCase();
  if (s === 'PUBLISHED' || s === 'ACTIVE') return 'published';
  if (s === 'DRAFT') return 'draft';
  return 'paused';
};

const activePromo = (o: any) => {
  const pct = Number(o?.promotionPercent) || 0;
  if (!pct || o?.promotionStatus === 'SUSPENDED') return 0;
  if (o?.promotionEndDate && new Date(o.promotionEndDate).getTime() < Date.now()) return 0;
  return pct;
};

export function toOffer(kind: OfferKind, o: any): Offer {
  const img = Array.isArray(o?.images) ? o.images[0] : undefined;
  const details: string[] =
    kind === 'listing'
      ? [
          o?.bedrooms ? `${o.bedrooms} chambre${o.bedrooms > 1 ? 's' : ''}` : '',
          o?.maxGuests ? `${o.maxGuests} voyageur${o.maxGuests > 1 ? 's' : ''}` : '',
        ]
      : [formatDuration(o?.duration), o?.maxGuests ? `max ${o.maxGuests} pers.` : ''];
  return {
    id: String(o?._id ?? o?.id ?? ''),
    title: o?.title || 'Sans titre',
    image: typeof img === 'string' ? img : img?.url,
    bucket: toBucket(o?.status),
    rawStatus: String(o?.status || ''),
    price: Number(o?.price) || 0,
    unit: CONFIG[kind].unit,
    label: kind === 'listing' ? listingTypeLabel(o?.type) : categoryLabel(o?.category || o?.type),
    place: [o?.city, kind === 'listing' ? '' : o?.location].filter(Boolean)[0] || o?.location || undefined,
    details: details.filter(Boolean),
    rating: Number(o?.rating ?? o?.stats?.rating) || 0,
    reviews: Number(o?.reviews ?? o?.reviewsCount ?? o?.stats?.reviews) || 0,
    promo: activePromo(o),
  };
}

export async function fetchAll(endpoint: string) {
  const all: any[] = [];
  for (let page = 1; page <= 10; page++) {
    const { data } = await api.get(endpoint, { params: { page, limit: 100, ...(endpoint.startsWith('/listings') ? { status: 'all' } : {}) } });
    const items = Array.isArray(data?.data) ? data.data : [];
    all.push(...items);
    const p = data?.pagination;
    if (!p || !(p.hasNext ?? (p.pages ? page < p.pages : false))) break;
  }
  return all;
}

/** "My offers" pages of the pro spaces: listings for hosts, services and experiences for providers. */
export function ProOffers({ kind }: { kind: OfferKind }) {
  const cfg = CONFIG[kind];
  const { toast } = useToast();
  const { bookings } = useProBookings();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const items = await fetchAll(cfg.endpoint);
      setOffers(items.map((o) => toOffer(kind, o)).filter((o) => o.id));
      setError(null);
    } catch (e: any) {
      setError(e?.response?.data?.error || e?.message || 'Impossible de charger vos offres.');
    } finally {
      setLoading(false);
    }
  }, [cfg.endpoint, kind]);

  useEffect(() => {
    load();
  }, [load]);

  // Bookings and revenue per offer, cancellations excluded.
  const stats = useMemo(() => {
    const map = new Map<string, { bookings: number; revenue: number; upcoming: number }>();
    const now = Date.now();
    for (const b of bookings) {
      if (!b.offerId || !earns(b)) continue;
      const s = map.get(b.offerId) || { bookings: 0, revenue: 0, upcoming: 0 };
      s.bookings += 1;
      s.revenue += b.price;
      if (b.start && b.start.getTime() >= now) s.upcoming += 1;
      map.set(b.offerId, s);
    }
    return map;
  }, [bookings]);

  const counts = useMemo(() => {
    const c = { all: offers.length, published: 0, draft: 0, paused: 0 };
    for (const o of offers) c[o.bucket] += 1;
    return c;
  }, [offers]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return offers.filter((o) => (filter === 'all' || o.bucket === filter) && (!q || o.title.toLowerCase().includes(q) || (o.place || '').toLowerCase().includes(q)));
  }, [offers, filter, query]);

  const setStatus = async (o: Offer, publish: boolean) => {
    setBusy(o.id);
    const paused = kind === 'listing' ? 'SUSPENDED' : kind === 'experience' ? 'DRAFT' : 'UNAVAILABLE';
    const status = publish ? 'PUBLISHED' : paused;
    try {
      if (kind === 'listing') await api.put(`/listings/${o.id}`, { status });
      else await api.patch(`/${kind === 'service' ? 'services' : 'experiences'}/${o.id}`, { status });
      setOffers((rows) => rows.map((x) => (x.id === o.id ? { ...x, rawStatus: status, bucket: toBucket(status) } : x)));
      toast({ title: publish ? 'Offre en ligne' : 'Offre mise en pause', description: publish ? 'Les voyageurs peuvent la réserver.' : 'Elle n’apparaît plus dans les recherches.' });
    } catch (e: any) {
      toast({ title: 'Mise à jour impossible', description: e?.response?.data?.error || e?.message, variant: 'destructive' });
    } finally {
      setBusy(null);
    }
  };

  const remove = async (o: Offer) => {
    setBusy(o.id);
    try {
      await api.delete(`/${kind === 'listing' ? 'listings' : kind === 'service' ? 'services' : 'experiences'}/${o.id}`);
      setOffers((rows) => rows.filter((x) => x.id !== o.id));
      toast({ title: 'Offre supprimée' });
    } catch (e: any) {
      toast({ title: 'Suppression impossible', description: e?.response?.data?.error || e?.message, variant: 'destructive' });
    } finally {
      setBusy(null);
      setConfirmDelete(null);
    }
  };

  const totals = useMemo(() => {
    let revenue = 0;
    let upcoming = 0;
    for (const o of offers) {
      const s = stats.get(o.id);
      if (s) {
        revenue += s.revenue;
        upcoming += s.upcoming;
      }
    }
    const rated = offers.filter((o) => o.rating > 0);
    return { revenue, upcoming, rating: rated.length ? rated.reduce((a, o) => a + o.rating, 0) / rated.length : 0 };
  }, [offers, stats]);

  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: 'Toutes' },
    { key: 'published', label: 'En ligne' },
    { key: 'draft', label: 'Brouillons' },
    { key: 'paused', label: 'En pause' },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold md:text-[34px]">{cfg.title}</h1>
          <p className="mt-1 text-muted-foreground">{cfg.subtitle}</p>
        </div>
        <Link href={cfg.newHref} className="inline-flex h-12 items-center gap-2 rounded-full bg-coral px-5 font-bold text-white shadow-[0_8px_20px_-6px_rgba(255,56,92,0.6)] hover:bg-coral-dark">
          <Plus className="h-5 w-5" /> {cfg.newLabel}
        </Link>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'En ligne', value: `${counts.published} / ${counts.all}`, icon: Play, tint: '#12A150' },
          { label: 'Réservations à venir', value: String(totals.upcoming), icon: CalendarCheck, tint: '#2563EB' },
          { label: 'Revenus', value: money(totals.revenue), icon: Wallet, tint: '#FF385C', hint: 'Toutes vos réservations, hors annulations' },
          { label: 'Note moyenne', value: totals.rating ? totals.rating.toFixed(1) : '–', icon: Star, tint: '#B45309' },
        ].map(({ label, value, icon: Icon, tint, hint }: { label: string; value: string; icon: typeof Wallet; tint: string; hint?: string }) => (
          <div key={label} className="min-w-0 rounded-3xl border border-border bg-card p-4" title={hint}>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ backgroundColor: `${tint}18` }}>
              <Icon className="h-5 w-5" style={{ color: tint }} />
            </span>
            <span className="mt-3 block truncate text-2xl font-extrabold">{loading ? '–' : value}</span>
            <span className="block truncate text-sm font-semibold text-muted-foreground">{label}</span>
          </div>
        ))}
      </div>

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Statut">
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
        <div className="relative lg:w-80">
          <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Titre ou ville…"
            aria-label={`Rechercher un ${cfg.noun}`}
            className="h-11 w-full rounded-full border border-border bg-card pe-4 ps-11 text-sm font-medium placeholder:font-normal placeholder:text-muted-foreground focus:border-ink focus:outline-none focus:ring-2 focus:ring-coral/25"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-96 animate-pulse rounded-3xl bg-secondary" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-3xl border border-border bg-card p-10 text-center">
          <p className="text-lg font-extrabold">Vos offres n'ont pas pu être chargées</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          <button onClick={load} className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-bold text-white hover:bg-ink/85">
            <RefreshCw className="h-4 w-4" /> Réessayer
          </button>
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center">
          <p className="text-lg font-extrabold">{offers.length ? 'Aucun résultat' : `Vous n'avez pas encore de ${cfg.noun}`}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            {offers.length ? 'Essayez un autre titre ou un autre filtre.' : 'Créez votre première offre : elle sera visible dès sa publication.'}
          </p>
          {!offers.length && (
            <Link href={cfg.newHref} className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-coral px-5 text-sm font-bold text-white hover:bg-coral-dark">
              <Plus className="h-4 w-4" /> {cfg.newLabel}
            </Link>
          )}
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((o) => {
            const s = stats.get(o.id) || { bookings: 0, revenue: 0, upcoming: 0 };
            const st = BUCKET[o.bucket];
            const working = busy === o.id;
            return (
              <li key={o.id} className="flex min-w-0 flex-col overflow-hidden rounded-3xl border border-border bg-card">
                <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
                  {o.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={resolveMediaUrl(o.image)} alt="" className={cn('absolute inset-0 h-full w-full object-cover', o.bucket !== 'published' && 'opacity-70 grayscale-[30%]')} />
                  )}
                  <span className={cn('absolute start-3 top-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-extrabold shadow-sm', st.cls)}>
                    <span className={cn('h-1.5 w-1.5 rounded-full', st.dot)} /> {st.label}
                  </span>
                  {o.promo > 0 && (
                    <span className="absolute end-3 top-3 inline-flex items-center gap-1 rounded-full bg-coral px-2.5 py-1 text-xs font-extrabold text-white shadow-sm">
                      <BadgePercent className="h-3.5 w-3.5" /> -{o.promo} %
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{o.label}</p>
                  <h3 className="mt-0.5 line-clamp-1 text-lg font-extrabold">{o.title}</h3>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-muted-foreground">
                    {o.place && (
                      <span className="inline-flex min-w-0 items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 flex-shrink-0" />
                        <span className="truncate">{o.place}</span>
                      </span>
                    )}
                    {o.details.map((d) => (
                      <span key={d}>{d}</span>
                    ))}
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <p>
                      <span className="text-lg font-extrabold">{money(o.price)}</span>
                      <span className="text-sm text-muted-foreground"> / {o.unit}</span>
                    </p>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold">
                      <Star className="h-3.5 w-3.5 fill-ink text-ink" />
                      {o.rating > 0 ? o.rating.toFixed(1) : 'Nouveau'}
                      {o.reviews > 0 && <span className="text-muted-foreground">({o.reviews})</span>}
                    </span>
                  </div>

                  <dl className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-sand p-3 text-center">
                    <div>
                      <dt className="text-[11px] font-semibold text-muted-foreground">Réservations</dt>
                      <dd className="font-extrabold">{s.bookings}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold text-muted-foreground">À venir</dt>
                      <dd className="font-extrabold">{s.upcoming}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-muted-foreground">Revenus</dt>
                      <dd className="truncate font-extrabold">{money(s.revenue)}</dd>
                    </div>
                  </dl>

                  <div className="mt-auto pt-4">
                    {confirmDelete === o.id ? (
                      <div className="rounded-2xl border border-red-200 bg-red-50 p-3">
                        <p className="text-sm font-bold text-red-800">Supprimer « {o.title} » ?</p>
                        <p className="mt-0.5 text-xs text-red-700">L'offre disparaît du site. Cette action est définitive.</p>
                        <div className="mt-3 flex gap-2">
                          <button disabled={working} onClick={() => remove(o)} className="inline-flex h-9 flex-1 items-center justify-center rounded-full bg-red-600 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50">
                            Supprimer
                          </button>
                          <button onClick={() => setConfirmDelete(null)} className="inline-flex h-9 flex-1 items-center justify-center rounded-full border border-border bg-card text-sm font-bold">
                            Annuler
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        {o.bucket === 'published' ? (
                          <button
                            disabled={working}
                            onClick={() => setStatus(o, false)}
                            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-border text-sm font-bold hover:border-ink disabled:opacity-50"
                          >
                            <Pause className="h-4 w-4" /> Mettre en pause
                          </button>
                        ) : (
                          <button
                            disabled={working}
                            onClick={() => setStatus(o, true)}
                            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-ink text-sm font-bold text-white hover:bg-ink/85 disabled:opacity-50"
                          >
                            <Play className="h-4 w-4" /> {o.bucket === 'draft' ? 'Publier' : 'Remettre en ligne'}
                          </button>
                        )}
                        <Link href={cfg.editPath(o.id)} aria-label={`Modifier ${o.title}`} title="Modifier" className="flex h-10 w-10 items-center justify-center rounded-full border border-border hover:border-ink">
                          <Pencil className="h-4 w-4" />
                        </Link>
                        <Link href={`${cfg.publicPath}/${o.id}`} aria-label={`Voir ${o.title} sur le site`} title="Voir sur le site" className="flex h-10 w-10 items-center justify-center rounded-full border border-border hover:border-ink">
                          <Eye className="h-4 w-4" />
                        </Link>
                        <button
                          onClick={() => setConfirmDelete(o.id)}
                          aria-label={`Supprimer ${o.title}`}
                          title="Supprimer"
                          className="flex h-10 w-10 items-center justify-center rounded-full border border-border hover:border-red-300 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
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
