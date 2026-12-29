'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchAllHostBookings } from '@/services/hostService';
import { Booking, toBooking } from './ProDashboard';

/** Bookings that bring money in (as the API's own revenue rule). */
export const earns = (b: Booking) => b.status !== 'cancelled' && b.status !== 'refunded';

/** Categorical slots in fixed order (validated palette); assigned by offer, never by rank. */
export const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];

export const OTHER = '#9a9a9a';

export const KIND_LABEL: Record<Booking['kind'], string> = {
  listing: 'Logement',
  experience: 'Expérience',
  service: 'Service',
};

export const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const monthName = (d: Date, short = false) =>
  d.toLocaleDateString('fr-FR', { month: short ? 'short' : 'long', ...(short ? {} : { year: 'numeric' }) }).replace('.', '');

/** All bookings of the pro, loaded once per page. */
export function useProBookings() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const items = await fetchAllHostBookings();
      setBookings(items.map(toBooking).filter((b) => b.id));
      setError(null);
    } catch (e: any) {
      setError(e?.response?.data?.error || e?.message || 'Impossible de charger les données.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { bookings, loading, error, reload: load };
}

/** One colour per offer, by title order so it stays stable when filters change. */
export function offerColors(bookings: Booking[]) {
  const titles = Array.from(new Set(bookings.map((b) => b.title))).sort((a, b) => a.localeCompare(b, 'fr'));
  // Past the eighth offer, the others share a neutral grey (a ninth hue would not stay distinguishable).
  return new Map(titles.map((t, i) => [t, i < SERIES.length ? SERIES[i] : OTHER]));
}
