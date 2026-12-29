'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, MapPin, Minus, Plus, Users, Star, Home, Compass, ConciergeBell, GraduationCap, Waves, BadgePercent, ArrowRight } from 'lucide-react';
import { api } from '@/lib/api';
import { isStudentType, listingTypeLabel } from '@/lib/offerLabels';
import { useLanguage } from '@/contexts/LanguageContext';

const DEFAULT_GUESTS = 2;
const MAX_GUESTS = 16;

/** Local YYYY-MM-DD (toISOString would give the UTC day). */
const localISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export default function Hero() {
  const { t, language } = useLanguage();
  const router = useRouter();
  const L = (en: string, fr: string, ar: string) =>
    language === 'en' ? en : language === 'fr' ? fr : ar;

  const [destination, setDestination] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState(DEFAULT_GUESTS);

  // The photo of the hero is a featured listing (not a student room), as in the app.
  const [featured, setFeatured] = useState<{ id: string; title: string; image: string; city?: string; type?: string; price?: number; rating?: number } | null>(null);
  const [bestPromo, setBestPromo] = useState(0);
  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([api.get('/listings?limit=50'), api.get('/experiences?limit=50'), api.get('/services?limit=50')]).then((res) => {
      if (cancelled) return;
      const lists = res.map((r) => (r.status === 'fulfilled' && Array.isArray(r.value.data?.data) ? r.value.data.data : []));
      const listings = lists[0].filter((l: any) => l?.images?.[0] && !isStudentType(l.type));
      const pick = listings.find((l: any) => l.isFeatured && l.type === 'VILLA') || listings.find((l: any) => l.isFeatured) || listings[0];
      if (pick) setFeatured({ id: String(pick._id), title: pick.title, image: pick.images[0], city: pick.city, type: pick.type, price: pick.price, rating: pick.rating });
      const now = Date.now();
      const percents = lists.flat().map((o: any) => (!o?.promotionEndDate || new Date(o.promotionEndDate).getTime() > now ? Number(o?.promotionPercent) || 0 : 0));
      setBestPromo(Math.max(0, ...percents));
    });
    return () => { cancelled = true; };
  }, []);

  // set after mount so server and client markup match
  const [today, setToday] = useState('');
  useEffect(() => setToday(localISO()), []);

  const handleCheckIn = (value: string) => {
    setCheckIn(value);
    // a departure on or before the arrival makes no sense
    if (checkOut && value && checkOut <= value) setCheckOut('');
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();

    if (destination.trim()) params.append('location', destination.trim());
    if (checkIn) params.append('checkIn', checkIn);
    if (checkOut) params.append('checkOut', checkOut);
    if (guests !== DEFAULT_GUESTS) params.append('guests', String(guests));

    const queryString = params.toString();
    router.push(`/properties${queryString ? '?' + queryString : ''}`);
  };

  const segment =
    'flex items-center gap-3 rounded-full px-5 py-3 transition-colors hover:bg-secondary focus-within:bg-secondary';
  const labelCls = 'block text-xs font-bold text-ink';
  const inputCls =
    'w-full bg-transparent text-sm font-medium text-ink placeholder:font-normal placeholder:text-muted-foreground focus:outline-none';
  const divider = <span className="my-3 hidden w-px bg-border md:block" aria-hidden />;

  const categories = [
    { href: '/properties', icon: Home, label: L('Stays', 'Logements', 'المساكن') },
    { href: '/experiences', icon: Compass, label: L('Experiences', 'Expériences', 'التجارب') },
    { href: '/services', icon: ConciergeBell, label: L('Services', 'Services', 'الخدمات') },
    { href: '/student-housing', icon: GraduationCap, label: L('Students', 'Étudiants', 'الطلبة') },
    { href: '/properties?location=Hammamet', icon: Waves, label: L('Seaside', 'Bord de mer', 'شاطئ البحر') },
    { href: '/promotions', icon: BadgePercent, label: L('Deals', 'Promotions', 'العروض') },
  ];

  return (
    <section className="px-3 pt-3 md:px-6 md:pt-4">
      <div className="relative isolate mx-auto flex min-h-[560px] max-w-7xl flex-col justify-end overflow-hidden rounded-[32px] bg-ink md:min-h-[600px]">
        {featured?.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={featured.image} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-coral/40 to-ink" />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/25 to-black/10" />

        <div className="w-full px-5 pb-6 pt-24 md:px-12 md:pb-10">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-sm font-semibold text-white backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-coral" aria-hidden />
            {L('Tunisia · Mediterranean · Culture', 'Tunisie · Méditerranée · Culture', 'تونس · المتوسط · ثقافة')}
          </p>
          <h1 className="mt-5 max-w-3xl text-4xl font-extrabold leading-[1.05] tracking-tight text-balance text-white md:text-[64px]">
            {t('hero.title')}
          </h1>
          <p className="mt-4 max-w-2xl text-lg font-medium text-white/90 drop-shadow md:text-xl">{t('hero.subtitle')}</p>

          <form
            onSubmit={handleSearch}
            role="search"
            className="mt-8 flex flex-col gap-1 rounded-3xl bg-white p-2 shadow-2xl md:flex-row md:items-stretch md:rounded-full"
          >
            <label className={`${segment} md:flex-[1.5]`}>
              <MapPin className="h-5 w-5 flex-shrink-0 text-coral" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className={labelCls}>{L('Where', 'Destination', 'الوجهة')}</span>
                <input
                  type="text"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder={t('hero.searchPlaceholder')}
                  className={inputCls}
                  autoComplete="off"
                />
              </span>
            </label>

            {divider}

            <label className={`${segment} md:flex-1`}>
              <span className="min-w-0 flex-1">
                <span className={labelCls}>{t('common.checkIn')}</span>
                <input type="date" value={checkIn} min={today || undefined} onChange={(e) => handleCheckIn(e.target.value)} className={inputCls} />
              </span>
            </label>

            {divider}

            <label className={`${segment} md:flex-1`}>
              <span className="min-w-0 flex-1">
                <span className={labelCls}>{t('common.checkOut')}</span>
                <input type="date" value={checkOut} min={checkIn || today || undefined} onChange={(e) => setCheckOut(e.target.value)} className={inputCls} />
              </span>
            </label>

            {divider}

            <div className={`${segment} md:flex-[0.9]`}>
              <Users className="h-5 w-5 flex-shrink-0 text-coral" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className={labelCls}>{L('Guests', 'Voyageurs', 'المسافرون')}</span>
                <span className="text-sm font-medium text-ink" aria-live="polite">{guests}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setGuests((g) => Math.max(1, g - 1))}
                  disabled={guests <= 1}
                  aria-label={L('Remove a guest', 'Retirer un voyageur', 'إزالة مسافر')}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-border hover:border-ink disabled:opacity-30"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setGuests((g) => Math.min(MAX_GUESTS, g + 1))}
                  disabled={guests >= MAX_GUESTS}
                  aria-label={L('Add a guest', 'Ajouter un voyageur', 'إضافة مسافر')}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-border hover:border-ink disabled:opacity-30"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </span>
            </div>

            <button
              type="submit"
              className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-coral px-8 text-[15px] font-bold text-white transition-colors hover:bg-coral-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2 md:h-auto"
            >
              <Search className="h-5 w-5" aria-hidden />
              {L('Search', 'Rechercher', 'بحث')}
            </button>
          </form>

          {featured && (
            <Link
              href={`/properties/${featured.id}`}
              className="mt-5 inline-flex max-w-full items-center gap-2 rounded-full bg-black/35 px-4 py-2 text-sm font-semibold text-white backdrop-blur-md hover:bg-black/50"
            >
              <span className="hidden whitespace-nowrap text-white/70 sm:inline">{L('On the photo', 'Sur la photo', 'في الصورة')} :</span>
              <span className="truncate">{[listingTypeLabel(featured.type), featured.city].filter(Boolean).join(' à ')}</span>
              {!!featured.price && <span className="hidden whitespace-nowrap text-white/70 sm:inline">· {featured.price} TND / {L('night', 'nuit', 'ليلة')}</span>}
              {!!featured.rating && (
                <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-white" />{Number(featured.rating).toFixed(1)}</span>
              )}
              <ArrowRight className="h-4 w-4 flex-shrink-0" />
            </Link>
          )}
        </div>
      </div>

      {/* Categories, as on the app's home */}
      <div className="mx-auto mt-6 max-w-6xl px-1">
        <div className="flex gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-6 md:overflow-visible">
          {categories.map(({ href, icon: Icon, label }) => (
            <Link
              key={label}
              href={href}
              className="group flex min-w-[104px] flex-col items-center gap-2 rounded-3xl border border-border bg-card px-3 py-4 transition hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-md"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sand transition-colors group-hover:bg-coral-soft">
                <Icon className="h-6 w-6 text-ink transition-colors group-hover:text-coral" />
              </span>
              <span className="text-sm font-bold">{label}</span>
            </Link>
          ))}
        </div>

        {bestPromo > 0 && (
          <Link
            href="/promotions"
            className="mt-5 flex items-center gap-4 rounded-3xl bg-coral-soft p-5 transition hover:shadow-md md:p-6"
          >
            <span className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-coral text-lg font-extrabold text-white">
              -{bestPromo}%
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-extrabold text-coral-dark">{L('Deals of the moment', 'Promotions du moment', 'عروض اللحظة')}</span>
              <span className="block text-sm font-medium text-coral-dark/80">
                {L(`Up to ${bestPromo}% off stays, experiences and services.`, `Jusqu'à -${bestPromo} % sur des logements, expériences et services.`, `تخفيض يصل إلى ${bestPromo}٪ على المساكن والتجارب والخدمات.`)}
              </span>
            </span>
            <ArrowRight className="h-5 w-5 flex-shrink-0 text-coral-dark" />
          </Link>
        )}
      </div>
    </section>
  );
}
