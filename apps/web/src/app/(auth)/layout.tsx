import Link from 'next/link';
import { Logo } from '@/components/layout/Logo';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col px-4 sm:px-8">
      <header className="flex h-16 items-center">
        <Link href="/" className="py-2">
          <Logo />
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center pb-16 pt-8">{children}</main>
    </div>
  );
}
