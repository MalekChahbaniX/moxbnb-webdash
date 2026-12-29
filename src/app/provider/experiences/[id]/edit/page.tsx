'use client';

import { useParams } from 'next/navigation';
import { ExperienceForm } from '@/components/pro/forms/ExperienceForm';

export default function EditExperiencePage() {
  const { id } = useParams<{ id: string }>();
  return <ExperienceForm editId={id} />;
}
