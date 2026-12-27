import { publisherPageMetadata } from '@/lib/page-metadata';
import { getCurrentSiteProfile } from '@/lib/site-config.server';
import { isPublicIntakeOnly, isReadOnlyDirectory } from '@/lib/directory-mode';
import { intakeContactMetadata, PublisherPageView } from '@/views/publisher-pages';

export async function generateMetadata() {
  const site = await getCurrentSiteProfile();
  if (isPublicIntakeOnly()) return intakeContactMetadata('en', site);
  return publisherPageMetadata('en', 'contact', site, isReadOnlyDirectory());
}

export default async function Page() {
  return await PublisherPageView({ locale: 'en', slug: 'contact' });
}
