'use client';

import Link from 'next/link';
import { Home, Wallet, CalendarCheck, Headset } from 'lucide-react';

const benefits = [
  { icon: Home, title: 'Logements', text: 'Appartements, maisons, villas' },
  { icon: Wallet, title: 'Revenus', text: "Gagnez de l'argent" },
  { icon: CalendarCheck, title: 'Calendrier', text: 'Gérez vos disponibilités' },
  { icon: Headset, title: 'Support', text: 'Assistance 24/7' },
];

export default function HostCTASection() {
  return (
    <section className="px-4 py-10 md:py-14">
      <div className="mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-ink text-white">
        <div className="grid lg:grid-cols-2">
          <div className="p-8 md:p-12">
            <h2 className="text-3xl font-extrabold tracking-tight text-balance md:text-4xl">
              Devenez hôte sur MoxBNB
            </h2>
            <p className="mt-4 max-w-[50ch] text-white/70">
              Gagnez un revenu supplémentaire en proposant votre logement, vos expériences ou vos
              services professionnels sur notre plateforme.
            </p>

            <ul className="mt-8 grid gap-5 sm:grid-cols-2">
              {benefits.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-3">
                  <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl bg-coral/15 text-coral">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span>
                    <span className="block font-bold">{title}</span>
                    <span className="block text-sm text-white/60">{text}</span>
                  </span>
                </li>
              ))}
            </ul>

            <Link
              href="/signup/host"
              className="mt-10 inline-flex h-12 items-center rounded-full bg-coral px-8 text-[15px] font-bold text-white transition-colors hover:bg-coral-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
            >
              Commencer à accueillir
            </Link>
          </div>

          <div className="relative hidden min-h-[380px] lg:block">
            <img
              src="https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=1000&h=800&fit=crop"
              alt="Un logement accueillant, prêt pour des voyageurs"
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
            />
          </div>
        </div>
      </div>
    </section>
  );
}