import { notFound } from 'next/navigation';

import { isLocale } from '@/lib/i18n';
import { adminMetadata } from '@/lib/page-metadata';
import { requireStaffPageContext } from '@/lib/page-auth';
import { StaffInbox, type InboxSearch } from '@/views/staff-inbox';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<InboxSearch> };
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return isLocale(locale) ? adminMetadata(locale) : {};
}

export default async function Page({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireStaffPageContext();
  return <StaffInbox locale={locale} search={await searchParams} />;
}
