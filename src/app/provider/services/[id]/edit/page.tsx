'use client';

import { useParams } from 'next/navigation';
import { ServiceForm } from '@/components/pro/forms/ServiceForm';

export default function EditServicePage() {
  const { id } = useParams<{ id: string }>();
  return <ServiceForm editId={id} />;
}
