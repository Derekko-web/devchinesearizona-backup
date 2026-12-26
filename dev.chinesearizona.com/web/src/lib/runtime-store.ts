import type { BusinessClaim, ModerationReport } from '@/lib/types';

const businessClaims: BusinessClaim[] = [];
const moderationReports: ModerationReport[] = [];
const entityReportCounts = new Map<string, number>();

function randomId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createBusinessClaim(
  businessName: string,
  claimantName: string,
  email: string,
  details?: {
    businessSlug?: string;
    businessId?: string;
    category?: string;
    city?: string;
    details?: string;
    heroImage?: string;
    gallery?: string[];
  }
): BusinessClaim {
  const claim = {
    id: randomId('claim'),
    businessId: details?.businessId,
    businessSlug: details?.businessSlug,
    businessName,
    claimantName,
    email,
    category: details?.category,
    city: details?.city,
    details: details?.details,
    heroImage: details?.heroImage,
    gallery: details?.gallery ?? [],
    status: 'pending' as const,
    createdAt: new Date().toISOString(),
  };

  businessClaims.push(claim);
  return claim;
}

export function getBusinessClaims(): BusinessClaim[] {
  return businessClaims;
}

export function createModerationReport(
  entitySlug: string,
  reason: string,
  entityType: ModerationReport['entityType'] = 'community_post'
): ModerationReport {
  const report = {
    id: randomId('report'),
    entityType,
    entitySlug,
    reason,
    createdAt: new Date().toISOString(),
  };

  moderationReports.push(report);
  entityReportCounts.set(entitySlug, (entityReportCounts.get(entitySlug) ?? 0) + 1);
  return report;
}

export function getModerationReports(): ModerationReport[] {
  return moderationReports;
}

export function getEntityReportCount(entitySlug: string): number {
  return entityReportCounts.get(entitySlug) ?? 0;
}
