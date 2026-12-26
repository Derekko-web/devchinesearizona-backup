import Link from 'next/link';
import type { ComponentProps } from 'react';

import type { linkActions } from '@/lib/directory-metrics';

type TrackedLinkProps = ComponentProps<typeof Link> & {
  eventType: (typeof linkActions)[number];
};

export function TrackedLink({ eventType, ...props }: TrackedLinkProps) {
  return <Link {...props} data-directory-event={eventType} />;
}
