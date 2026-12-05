'use client';

import Link from 'next/link';
import { FormEvent, Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { authService } from '@/services/authService';

function ResetPasswordContent() {
  const token = useSearchParams().get('token');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setSaving(true);
    try {
      await authService.resetPassword(token || '', password);
      setDone(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const inputClass = 'w-full rounded-lg border px-4 py-3 outline-none focus:border-rose-500';

  return (
    <main className="min-h-screen bg-background px-6 py-16">
      <section className="mx-auto max-w-md rounded-2xl border bg-card p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-foreground">Nouveau mot de passe</h1>
        {!token ? (
          <>
            <p className="mt-3 text-muted-foreground">Le lien de réinitialisation est incomplet.</p>
            <Link href="/forgot-password" className="mt-6 inline-flex rounded-lg bg-rose-600 px-5 py-3 font-medium text-white hover:bg-rose-700">
              Demander un nouveau lien
            </Link>
          </>
        ) : done ? (
          <>
            <p className="mt-3 text-muted-foreground">Votre mot de passe a été changé. Vous pouvez vous connecter.</p>
            <Link href="/login" className="mt-6 inline-flex rounded-lg bg-rose-600 px-5 py-3 font-medium text-white hover:bg-rose-700">
              Se connecter
            </Link>
          </>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-4">
            <input
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nouveau mot de passe"
              className={inputClass}
            />
            <input
              type="password"
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Confirmer le mot de passe"
              className={inputClass}
            />
            {error && (
              <p className="text-sm text-red-600">
                {error}{' '}
                {error.includes('expiré') && (
                  <Link href="/forgot-password" className="underline">Nouveau lien</Link>
                )}
              </p>
            )}
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-lg bg-rose-600 px-5 py-3 font-medium text-white transition hover:bg-rose-700 disabled:opacity-60"
            >
              {saving ? 'Enregistrement…' : 'Changer le mot de passe'}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-background" />}>
      <ResetPasswordContent />
    </Suspense>
  );
}
