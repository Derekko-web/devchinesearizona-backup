import { notFound } from 'next/navigation';

import { cityCategoryMetadata } from '@/lib/page-metadata';
import { parseListingPage } from '@/lib/listing-pages';
import { getCurrentSiteProfile } from '@/lib/site-config.server';
import { CityCategoryPageView } from '@/views/site-pages';

type PageProps = {
  params: Promise<{
    slug: string;
    category: string;
  }>;
  // ?page=N: 24 listings per page (#619).
  searchParams: Promise<{ page?: string }>;
};

export async function generateMetadata({ params, searchParams }: PageProps) {
  const { slug, category } = await params;
  const site = await getCurrentSiteProfile();
  const page = parseListingPage((await searchParams).page);
  return (await cityCategoryMetadata('en', slug, category, site, page)) ?? {};
}

export default async function Page({ params, searchParams }: PageProps) {
  const { slug, category } = await params;
  const site = await getCurrentSiteProfile();
  const page = parseListingPage((await searchParams).page);
  const rendered = await CityCategoryPageView({ locale: 'en', city: slug, category, site, page });
  if (!rendered) {
    notFound();
  }

  return rendered;
}
