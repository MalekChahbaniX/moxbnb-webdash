'use client';

import { ProShell } from '@/components/pro/ProShell';
import { HostGuard } from '@/components/auth/AuthGuard';

export default function HostLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <HostGuard>
      <ProShell role="host">{children}</ProShell>
    </HostGuard>
  );
}
