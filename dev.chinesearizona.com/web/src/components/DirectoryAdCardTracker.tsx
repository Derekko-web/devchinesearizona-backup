'use client';

import { useEffect, useRef } from 'react';

import { trackDirectoryAdEvent, type DirectoryAdTarget } from '@/lib/directory-ad-tracking.client';

type DirectoryAdCardTrackerProps = DirectoryAdTarget & { children: React.ReactNode };

export function DirectoryAdCardTracker({
  businessId,
  campaignId,
  children,
  pagePath,
}: DirectoryAdCardTrackerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
      if (document.visibilityState !== 'visible' ||
          !entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.35)) return;
      trackDirectoryAdEvent({ businessId, campaignId, pagePath }, 'impression');
      observer.disconnect();
    }, { threshold: 0.35 });

    observer.observe(node);
    return () => observer.disconnect();
  }, [businessId, campaignId, pagePath]);

  function handleClickCapture(event: React.MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element) || !event.target.closest('[data-directory-ad-click="true"]')) return;
    trackDirectoryAdEvent({ businessId, campaignId, pagePath }, 'click', event.isTrusted);
  }

  return (
    <div ref={containerRef} onClickCapture={handleClickCapture}>
      {children}
    </div>
  );
}
