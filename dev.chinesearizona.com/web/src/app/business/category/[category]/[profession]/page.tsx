import { notFound } from 'next/navigation';

import { professionMetadata } from '@/lib/page-metadata';
import { getCurrentSiteProfile } from '@/lib/site-config.server';
import { ProfessionPageView } from '@/views/site-pages';

type PageProps = {
  params: Promise<{
    category: string;
    profession: string;
  }>;
};

export async function generateMetadata({ params }: PageProps) {
  const { category, profession } = await params;
  const site = await getCurrentSiteProfile();
  return (await professionMetadata('en', category, profession, site)) ?? {};
}

export default async function Page({ params }: PageProps) {
  const { category, profession } = await params;
  const site = await getCurrentSiteProfile();
  const rendered = await ProfessionPageView({ locale: 'en', category, profession, site });
  if (!rendered) {
    notFound();
  }

  return rendered;
}
