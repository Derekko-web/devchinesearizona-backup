import { notFound } from 'next/navigation';

import { metroCategoryMetadata } from '@/lib/page-metadata';
import { parseListingPage } from '@/lib/listing-pages';
import { getCurrentSiteProfile } from '@/lib/site-config.server';
import { MetroCategoryPageView } from '@/views/site-pages';

type PageProps = {
  params: Promise<{
    category: string;
  }>;
  // ?page=N: 24 listings per page (#619).
  searchParams: Promise<{ page?: string }>;
};

export async function generateMetadata({ params, searchParams }: PageProps) {
  const { category } = await params;
  const site = await getCurrentSiteProfile();
  const page = parseListingPage((await searchParams).page);
  return (await metroCategoryMetadata('en', category, site, page)) ?? {};
}

export default async function Page({ params, searchParams }: PageProps) {
  const { category } = await params;
  const site = await getCurrentSiteProfile();
  const page = parseListingPage((await searchParams).page);
  const rendered = await MetroCategoryPageView({ locale: 'en', category, site, page });
  if (!rendered) {
    notFound();
  }

  return rendered;
}
