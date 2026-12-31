import type { Metadata } from 'next';
import { AskRoom } from '@/components/ask/AskRoom';

export const metadata: Metadata = { title: 'Ask' };

export default function AskPage() {
  return <AskRoom kind="documents" />;
}
