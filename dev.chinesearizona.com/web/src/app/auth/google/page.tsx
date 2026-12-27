import { redirect } from 'next/navigation';

import { GoogleAuthStartClient } from '@/components/auth/GoogleAuthStartClient';
import { buildAuthPath } from '@/lib/auth';
import { authLoginOptions } from '@/lib/auth-login-options';
import { authMetadata } from '@/lib/page-metadata';

type PageProps = {
  searchParams: Promise<{
    next?: string;
  }>;
};

export const dynamic = 'force-dynamic';
export const metadata = authMetadata('en');

export default async function Page({ searchParams }: PageProps) {
  const { next } = await searchParams;
  if (!authLoginOptions().googleLogin) redirect(buildAuthPath('en', next));
  return <GoogleAuthStartClient locale="en" initialNext={next} />;
}
