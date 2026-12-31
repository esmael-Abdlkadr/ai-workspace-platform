import { BookMarked, FileStack, Files, MessageCircleQuestion, PenLine } from 'lucide-react';

export const NAVIGATION = [
  { href: '/agents', label: 'New page', icon: PenLine },
  { href: '/pages', label: 'Pages', icon: FileStack },
  { href: '/documents', label: 'Documents', icon: Files },
  { href: '/memory', label: 'Memory', icon: BookMarked },
  { href: '/ask', label: 'Ask', icon: MessageCircleQuestion },
] as const;

export function isCurrent(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
