import type { Metadata } from 'next';

import { isPublicIntakeOnly, isReadOnlyDirectory } from '@/lib/directory-mode';
import { NewsletterUnsubscribeView } from '@/views/newsletter-unsubscribe-page';

type PageProps = {
  searchParams: Promise<{ token?: string | string[]; status?: string | string[] }>;
};

export const metadata: Metadata = {
  title: 'Unsubscribe | 取消訂閱',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function Page({ searchParams }: PageProps) {
  // Every site in this process uses the same subscription store.
  if (isReadOnlyDirectory() || isPublicIntakeOnly()) return <NewsletterUnsubscribeView paused />;
  const { token, status } = await searchParams;
  return (
    <NewsletterUnsubscribeView
      token={typeof token === 'string' ? token : undefined}
      status={typeof status === 'string' ? status : undefined}
    />
  );
}
