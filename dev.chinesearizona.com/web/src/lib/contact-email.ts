import type { SiteProfile } from '@/lib/site-config';

// The site's contact address, or null while its mailbox cannot receive mail
// (#541). Pages print or link the address only through this, so turning on
// `publisher.contactEmailReceivesMail` in a site profile brings it back.
export function publicContactEmail(site: SiteProfile): string | null {
  return site.publisher.contactEmailReceivesMail ? site.publisher.contactEmail : null;
}
