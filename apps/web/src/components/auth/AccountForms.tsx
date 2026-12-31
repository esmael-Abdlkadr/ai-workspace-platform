'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authClient, signOut, useSession } from '@/lib/auth-client';

type Notice = { good: boolean; text: string } | null;

const MIN_PASSWORD = 8;
const FIELD = 'mt-1.5 h-11 w-full rounded-lg border border-line bg-paper px-4 text-base font-normal outline-none focus:border-accent';
const BUTTON = 'h-11 rounded-lg bg-accent px-5 text-sm font-semibold text-white disabled:opacity-30';

export function AccountForms() {
  const { data: session, isPending } = useSession();
  const router = useRouter();

  if (isPending || !session) return <div className="mt-8 h-64 animate-pulse bg-paper/60" />;
  const { user } = session;
  const isGuest = 'isAnonymous' in user && Boolean(user.isAnonymous);

  const leave = async () => {
    await signOut();
    router.push('/login');
  };

  return (
    <>
      {isGuest ? (
        <p className="mt-6 text-lg leading-relaxed text-soft">
          You are a guest. Your workspace is deleted after 2 days.{' '}
          <Link href="/signup" className="font-medium text-ink underline underline-offset-4">
            Create an account
          </Link>{' '}
          to start one that stays.
        </p>
      ) : (
        <>
          <p className="mt-1.5 text-soft">{user.email}</p>
          <NameForm name={user.name} />
          <PasswordForm />
        </>
      )}
      <button
        type="button"
        onClick={() => void leave()}
        className="mt-10 h-11 rounded-lg border border-line bg-paper px-5 text-sm font-semibold hover:border-soft"
      >
        Sign out
      </button>
    </>
  );
}

function NameForm({ name: current }: { name: string }) {
  const [name, setName] = useState(current);
  const [notice, setNotice] = useState<Notice>(null);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const { error } = await authClient.updateUser({ name: name.trim() });
    setNotice(error ? { good: false, text: 'The name could not be saved. Please try again.' } : { good: true, text: 'Saved.' });
  };

  return (
    <form onSubmit={(event) => void save(event)} className="mt-8 border-t border-line pt-6">
      <label className="block text-sm font-medium">
        Name
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} className={FIELD} />
      </label>
      <div className="mt-4 flex items-center gap-4">
        <button type="submit" disabled={!name.trim() || name.trim() === current} className={BUTTON}>
          Save name
        </button>
        <NoticeText notice={notice} />
      </div>
    </form>
  );
}

function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [notice, setNotice] = useState<Notice>(null);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const { error } = await authClient.changePassword({ currentPassword, newPassword });
    if (error) {
      setNotice({ good: false, text: error.message ?? 'The password could not be changed.' });
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setNotice({ good: true, text: 'Your password is changed.' });
  };

  return (
    <form onSubmit={(event) => void save(event)} className="mt-8 border-t border-line pt-6">
      <label className="block text-sm font-medium">
        Current password
        <input
          type="password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          autoComplete="current-password"
          className={FIELD}
        />
      </label>
      <label className="mt-4 block text-sm font-medium">
        New password, at least {MIN_PASSWORD} characters
        <input
          type="password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          autoComplete="new-password"
          className={FIELD}
        />
      </label>
      <div className="mt-4 flex items-center gap-4">
        <button type="submit" disabled={!currentPassword || newPassword.length < MIN_PASSWORD} className={BUTTON}>
          Change password
        </button>
        <NoticeText notice={notice} />
      </div>
    </form>
  );
}

function NoticeText({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return (
    <p role="status" className={notice.good ? 'text-sm text-soft' : 'text-sm text-critic'}>
      {notice.text}
    </p>
  );
}
