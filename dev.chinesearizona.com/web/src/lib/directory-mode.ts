import 'server-only';

import { isSupabaseConfigured } from '@/lib/supabase';

// Only an explicitly selected, reviewed public export can replace live reads.
// The exported dataset and its review metadata stay outside the repository.
export function isReadOnlyDirectory(): boolean {
  return process.env.DIRECTORY_SOURCE === 'snapshot';
}

// Local browsing and three moderated intake forms can run before account migration.
export function isPublicIntakeOnly(): boolean {
  return process.env.DIRECTORY_SOURCE === 'local' && process.env.DIRECTORY_PUBLIC_INTAKE_ONLY === '1';
}

// Local development and the explicit Playwright test server may use fixtures.
// Missing production credentials are a configuration error, not permission
// to publish test listings.
export function directoryFixturesEnabled() {
  if (process.env.DIRECTORY_SOURCE) return false;
  return process.env.NODE_ENV === 'test' ||
    process.env.PLAYWRIGHT_E2E === '1' ||
    (process.env.NODE_ENV === 'development' &&
      (process.env.DIRECTORY_USE_FIXTURES === '1' || !isSupabaseConfigured()));
}
