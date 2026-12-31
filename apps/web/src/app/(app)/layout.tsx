import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { MobileHeader } from '@/components/layout/MobileHeader';
import { MobileNav } from '@/components/layout/MobileNav';
import { Rail } from '@/components/layout/Rail';
import { WorkspaceProvider } from '@/components/workspace/WorkspaceProvider';
import { auth } from '@/lib/auth';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/login');
  const { name, email, isAnonymous } = session.user;

  return (
    <WorkspaceProvider>
      <div className="app-frame flex h-dvh overflow-hidden">
        <Rail name={name} note={isAnonymous ? 'Deleted after 2 days' : email} />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileHeader />
          <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
          <MobileNav />
        </div>
      </div>
    </WorkspaceProvider>
  );
}
