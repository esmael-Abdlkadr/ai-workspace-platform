import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { Hero } from '@/components/landing/Hero';
import { HowItWorks } from '@/components/landing/HowItWorks';
import { Navbar } from '@/components/landing/Navbar';
import { TechStack } from '@/components/landing/TechStack';
import { auth } from '@/lib/auth';

export default async function LandingPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) redirect('/agents');

  return (
    <main>
      <Navbar />
      <Hero />
      <HowItWorks />
      <TechStack />
    </main>
  );
}
