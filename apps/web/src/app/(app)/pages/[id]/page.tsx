import type { Metadata } from 'next';
import { Desk } from '@/components/desk/Desk';

export const metadata: Metadata = { title: 'Page' };

export default async function PageDesk({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Desk key={id} taskId={id} />;
}
