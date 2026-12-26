import { EmailConfirmation } from '@/components/auth/EmailConfirmation';

export const metadata = {
  title: 'Confirm email · 確認信箱',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
};

export default function Page() {
  return <EmailConfirmation />;
}
