import { notFound } from 'next/navigation';

import { professionMetadata } from '@/lib/page-metadata';
import { parseListingPage } from '@/lib/listing-pages';
import { getCurrentSiteProfile } from '@/lib/site-config.server';
import { ProfessionPageView } from '@/views/site-pages';

type PageProps = {
  params: Promise<{
    category: string;
    profession: string;
  }>;
  // ?page=N: 24 listings per page (#619).
  searchParams: Promise<{ page?: string }>;
};

export async function generateMetadata({ params, searchParams }: PageProps) {
  const { category, profession } = await params;
  const site = await getCurrentSiteProfile();
  const page = parseListingPage((await searchParams).page);
  return (await professionMetadata('en', category, profession, site, page)) ?? {};
}

export default async function Page({ params, searchParams }: PageProps) {
  const { category, profession } = await params;
  const site = await getCurrentSiteProfile();
  const page = parseListingPage((await searchParams).page);
  const rendered = await ProfessionPageView({ locale: 'en', category, profession, site, page });
  if (!rendered) {
    notFound();
  }

  return rendered;
}
