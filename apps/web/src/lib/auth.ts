import { APIError, betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { anonymous } from 'better-auth/plugins';
import { db, user, session, account, verification, copySampleWorkspace } from '@workspace/db';
import { limitMessage } from './limits';

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: { user, session, account, verification },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  socialProviders:
    googleClientId && googleClientSecret
      ? { google: { clientId: googleClientId, clientSecret: googleClientSecret } }
      : {},
  plugins: [anonymous({ emailDomainName: 'guest.example', generateName: () => 'Guest' })],
  trustedOrigins: [process.env.BETTER_AUTH_URL ?? 'http://localhost:3000'],
  databaseHooks: {
    user: {
      create: {
        before: async () => {
          const message = await limitMessage('account');
          if (message) throw new APIError('TOO_MANY_REQUESTS', { message });
        },
        after: async (newUser) => {
          await copySampleWorkspace(newUser.id);
        },
      },
    },
  },
});

export type Auth = typeof auth;
