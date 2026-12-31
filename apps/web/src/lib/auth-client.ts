'use client';

import { anonymousClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  baseURL: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
  plugins: [anonymousClient()],
});

export const { signIn, signUp, signOut, useSession } = authClient;

export const googleSignInEnabled = process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === 'true';
