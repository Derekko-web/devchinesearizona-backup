import { adminMetadata } from '@/lib/page-metadata';
import { requireStaffPageContext } from '@/lib/page-auth';
import { StaffInbox, type InboxSearch } from '@/views/staff-inbox';

export const metadata = adminMetadata('en');
export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<InboxSearch> }) {
  await requireStaffPageContext();
  return <StaffInbox locale="en" search={await searchParams} />;
}
