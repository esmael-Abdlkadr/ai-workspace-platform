import type { Metadata } from 'next';
import { AskRoom } from '@/components/ask/AskRoom';

export const metadata: Metadata = { title: 'Open chat' };

export default function OpenChatPage() {
  return <AskRoom kind="open" />;
}
