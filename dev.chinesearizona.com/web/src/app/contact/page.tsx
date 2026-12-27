import { publisherPageMetadata } from '@/lib/page-metadata';
import { getCurrentSiteProfile } from '@/lib/site-config.server';
import { isPublicIntakeOnly, isReadOnlyDirectory } from '@/lib/directory-mode';
import { intakeContactMetadata, PublisherPageView } from '@/views/publisher-pages';

type ContactProps = { searchParams: Promise<{ topic?: string | string[] }> };

export async function generateMetadata({ searchParams }: ContactProps) {
  const site = await getCurrentSiteProfile();
  if (isPublicIntakeOnly()) return intakeContactMetadata('en', site, (await searchParams).topic);
  return publisherPageMetadata('en', 'contact', site, isReadOnlyDirectory());
}

export default async function Page({ searchParams }: ContactProps) {
  return await PublisherPageView({ locale: 'en', slug: 'contact', topic: (await searchParams).topic });
}
