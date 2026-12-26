'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

import type { SearchMetric } from '@/lib/directory-metrics';
import { captureTaggedLanding, trackBrowserMetric, trackDirectoryActivation } from '@/lib/directory-metrics.client';

// Count a committed, visible page once, including same-path Next navigations.
// A prefetched page, hidden tab or StrictMode's discarded effect sends nothing.
function useVisibleNavigation(metric?: SearchMetric) {
  const navigation = useSearchParams();
  useEffect(() => {
    let pending = true;
    function record() {
      if (!pending || document.visibilityState !== 'visible') return;
      pending = false;
      captureTaggedLanding();
      if (metric) trackBrowserMetric(metric);
    }
    queueMicrotask(record);
    document.addEventListener('visibilitychange', record);
    return () => {
      pending = false;
      document.removeEventListener('visibilitychange', record);
    };
  }, [metric, navigation]);
}

export function DirectorySearchMetric({ type }: { type: SearchMetric }) {
  useVisibleNavigation(type);
  return null;
}

// One listener for the whole Arizona site, including nested related listings.
// The nearest business owns its buttons, even on another listing's page.
export function DirectoryMetricsTracker() {
  useVisibleNavigation();
  useEffect(() => {
    document.addEventListener('click', trackDirectoryActivation, true);
    document.addEventListener('auxclick', trackDirectoryActivation, true);
    return () => {
      document.removeEventListener('click', trackDirectoryActivation, true);
      document.removeEventListener('auxclick', trackDirectoryActivation, true);
    };
  }, []);
  return null;
}
