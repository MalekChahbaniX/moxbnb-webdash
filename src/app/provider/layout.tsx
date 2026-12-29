'use client';

import { ProShell } from '@/components/pro/ProShell';
import { ProviderGuard } from '@/components/auth/AuthGuard';

export default function ProviderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProviderGuard>
      <ProShell role="provider">{children}</ProShell>
    </ProviderGuard>
  );
}
