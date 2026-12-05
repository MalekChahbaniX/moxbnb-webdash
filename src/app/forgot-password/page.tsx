'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { authService } from '@/services/authService';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSending(true);
    try {
      await authService.forgotPassword(email.trim());
      setSent(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="min-h-screen bg-background px-6 py-16">
      <section className="mx-auto max-w-md rounded-2xl border bg-card p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-foreground">Mot de passe oublié</h1>
        {sent ? (
          <>
            <p className="mt-3 text-muted-foreground">
              Si un compte existe avec l&apos;adresse <strong>{email}</strong>, vous allez recevoir un email avec un
              lien pour choisir un nouveau mot de passe. Le lien est valable une heure.
            </p>
            <p className="mt-3 text-sm text-muted-foreground">Pensez à vérifier vos courriers indésirables.</p>
            <Link
              href="/login"
              className="mt-7 inline-flex rounded-lg bg-rose-600 px-5 py-3 font-medium text-white transition hover:bg-rose-700"
            >
              Retour à la connexion
            </Link>
          </>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-4">
            <p className="text-muted-foreground">
              Saisissez l&apos;adresse email de votre compte. Nous vous enverrons un lien de réinitialisation.
            </p>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="vous@exemple.com"
              className="w-full rounded-lg border px-4 py-3 outline-none focus:border-rose-500"
            />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={sending}
              className="w-full rounded-lg bg-rose-600 px-5 py-3 font-medium text-white transition hover:bg-rose-700 disabled:opacity-60"
            >
              {sending ? 'Envoi…' : 'Envoyer le lien'}
            </button>
            <Link href="/login" className="block text-center text-sm text-muted-foreground hover:text-rose-600">
              Retour à la connexion
            </Link>
          </form>
        )}
      </section>
    </main>
  );
}
