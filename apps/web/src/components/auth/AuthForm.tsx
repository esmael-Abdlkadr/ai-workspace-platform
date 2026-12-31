'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { TryDemoButton } from '@/components/landing/TryDemoButton';
import { googleSignInEnabled, signIn, signUp } from '@/lib/auth-client';

type Mode = 'login' | 'signup';

const TEXT = {
  login: {
    title: 'Welcome back',
    submit: 'Sign in',
    failed: 'The email or the password is not right.',
    question: 'No account yet?',
    other: { href: '/signup', label: 'Create one' },
  },
  signup: {
    title: 'Create an account',
    submit: 'Create account',
    failed: 'The account could not be created. Please try again.',
    question: 'Already have an account?',
    other: { href: '/login', label: 'Sign in' },
  },
} as const;

const MIN_PASSWORD = 8;
const FIELD =
  'mt-1.5 h-12 w-full rounded-lg border border-line bg-paper px-4 text-base font-normal outline-none focus:border-accent';

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const text = TEXT[mode];
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result =
        mode === 'login' ? await signIn.email({ email, password }) : await signUp.email({ name, email, password });
      if (!result.error) {
        router.push('/agents');
        return;
      }
      setError(result.error.message ?? text.failed);
    } catch {
      setError('Something went wrong. Please try again.');
    }
    setBusy(false);
  };

  const signInWithGoogle = async () => {
    setError(null);
    const result = await signIn.social({ provider: 'google', callbackURL: '/agents' });
    if (result.error) setError('Google sign-in did not work. Please try again.');
  };

  return (
    <div className="w-full max-w-[26rem]">
      <h1 className="text-4xl font-semibold tracking-tight">{text.title}</h1>
      <form onSubmit={(event) => void submit(event)} className="mt-8 space-y-5">
        {mode === 'signup' && (
          <label className="block text-sm font-medium">
            Name
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="name"
              required
              maxLength={80}
              className={FIELD}
            />
          </label>
        )}
        <label className="block text-sm font-medium">
          Email
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
            className={FIELD}
          />
        </label>
        <div className="relative">
          <label className="block text-sm font-medium">
            Password
            <input
              type={visible ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              minLength={mode === 'signup' ? MIN_PASSWORD : undefined}
              className={`${FIELD} pr-12`}
            />
          </label>
          <button
            type="button"
            onClick={() => setVisible((value) => !value)}
            aria-label={visible ? 'Hide the password' : 'Show the password'}
            className="absolute bottom-0.5 right-0.5 grid size-11 place-items-center text-soft hover:text-ink"
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
          {mode === 'signup' && <p className="mt-1.5 text-sm text-soft">At least {MIN_PASSWORD} characters.</p>}
        </div>
        {error && (
          <p role="alert" className="text-sm text-critic">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-accent text-base font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {busy && <Loader2 className="size-4 animate-spin" />}
          {text.submit}
        </button>
        {googleSignInEnabled && (
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="h-12 w-full rounded-lg border border-line bg-paper text-base font-semibold hover:border-soft"
          >
            Continue with Google
          </button>
        )}
      </form>
      <p className="mt-5 text-sm text-soft">
        {text.question}{' '}
        <Link href={text.other.href} className="font-medium text-ink underline underline-offset-4">
          {text.other.label}
        </Link>
      </p>
      <div className="mt-10 border-t border-line pt-6">
        <p className="mb-3 text-sm text-soft">Only want to look around?</p>
        <TryDemoButton className="w-full" />
      </div>
    </div>
  );
}
