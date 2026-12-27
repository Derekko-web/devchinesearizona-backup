import { notFound } from 'next/navigation';

import Unsubscribe, { metadata as unsubscribeMetadata } from '@/app/newsletter/unsubscribe/page';

export const metadata = unsubscribeMetadata;

type PageProps = Parameters<typeof Unsubscribe>[0] & { params: Promise<{ locale: string }> };

export default async function Page({ params, searchParams }: PageProps) {
  if ((await params).locale !== 'zh') notFound();
  return Unsubscribe({ searchParams });
}
