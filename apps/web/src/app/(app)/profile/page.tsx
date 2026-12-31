import type { Metadata } from 'next';
import { AccountForms } from '@/components/auth/AccountForms';

export const metadata: Metadata = { title: 'Account' };

export default function ProfilePage() {
  return (
    <div className="mx-auto max-w-[36rem] px-4 py-8 sm:px-8 sm:py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Account</h1>
      <AccountForms />
    </div>
  );
}
