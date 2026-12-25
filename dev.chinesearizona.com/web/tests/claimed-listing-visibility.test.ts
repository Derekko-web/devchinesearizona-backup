import { describe, expect, it } from 'vitest';

import { rowToBusiness } from '@/lib/directory';
import {
  isPublicDirectoryBusiness,
  qualifiesForHomepageFeature,
  shouldNoIndexDirectoryBusiness,
} from '@/lib/directory-visibility';

const approved = rowToBusiness({
  id: 'owner-submitted',
  slug: 'owner-submitted',
  status: 'live',
  name_en: 'A local tutor',
  city: 'Phoenix',
  description_en: 'English and Mandarin tuition in Phoenix. '.repeat(6),
  verification_state: 'claimed',
});

describe('owner-approved listings without public contact details (#565)', () => {
  it('allows a city after an approved claim without advertising or indexing the profile', () => {
    const linkedImport = { ...approved, verificationState: 'editor_verified' as const, ownerProfileSlug: 'tutor' };
    for (const listing of [approved, linkedImport]) {
      expect(isPublicDirectoryBusiness(listing)).toBe(true);
      expect(qualifiesForHomepageFeature(listing)).toBe(false);
      expect(shouldNoIndexDirectoryBusiness(listing)).toBe(true);
    }
  });

  it('still rejects blank locations, unrelated imports, placeholders and inactive records', () => {
    expect(isPublicDirectoryBusiness({ ...approved, city: ' ', address: '  ' })).toBe(false);
    expect(isPublicDirectoryBusiness({ ...approved, verificationState: 'editor_verified', ownerProfileSlug: ' ' })).toBe(false);
    expect(isPublicDirectoryBusiness({ ...approved, verificationState: 'unverified', ownerProfileSlug: 'pending' })).toBe(false);
    expect(isPublicDirectoryBusiness({ ...approved, phone: '480-555-0100' })).toBe(false);
    for (const status of ['planned', 'pending_review', 'suppressed'] as const) {
      expect(isPublicDirectoryBusiness({ ...approved, status })).toBe(false);
    }
  });
});
