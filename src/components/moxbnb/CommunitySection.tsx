'use client';

import { Shield, Users, Star, MessageSquare } from 'lucide-react';

const features = [
  {
    icon: Shield,
    title: 'Communauté de confiance',
    description: 'Profils vérifiés et système de notation pour une expérience sécurisée',
  },
  {
    icon: Users,
    title: 'Connexions authentiques',
    description: 'Rencontrez des hôtes et voyageurs passionnés par la Tunisie',
  },
  {
    icon: Star,
    title: 'Avis transparents',
    description: 'Des avis authentiques pour vous aider à faire le bon choix',
  },
  {
    icon: MessageSquare,
    title: 'Communication directe',
    description: 'Échangez directement avec vos hôtes et prestataires',
  },
];

export default function CommunitySection() {
  return (
    <section>
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-10 md:py-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight text-balance md:text-4xl">
            Une communauté basée sur la confiance
          </h2>
          <p className="mt-4 max-w-[45ch] text-muted-foreground">
            MoxBNB connecte des voyageurs et des hôtes dans toute la Tunisie.
          </p>
        </div>

        <dl className="grid gap-4 sm:grid-cols-2">
          {features.map(({ icon: Icon, title, description }) => (
            <div key={title} className="rounded-3xl border border-border bg-card p-5">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-coral-soft"><Icon className="h-5 w-5 text-coral" aria-hidden /></span>
              <dt className="mt-4 font-extrabold">{title}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}