import { CalendarDays, FileWarning, ShieldAlert } from 'lucide-react';

import { EmptyState } from '@/components/EmptyState';
import { BusinessCorrectionsPanel } from '@/components/admin/BusinessCorrectionsPanel';
import { getCorrectionQueue } from '@/lib/directory-correction-store';
import { BusinessClaimApprovalCard } from '@/components/admin/BusinessClaimApprovalCard';
import { DiscoverArizonaAdminPanel } from '@/components/admin/DiscoverArizonaAdminPanel';
import { RadarAdminPanel } from '@/components/admin/RadarAdminPanel';
import { AdminLeadOverview } from '@/components/directory/BusinessLeadPanels';
import { getAdminSnapshot } from '@/lib/content';
import { getDiscoverAdminQueue } from '@/lib/discover-arizona';
import { getRadarAdminSnapshotAsync } from '@/lib/radar';
import { isDataServiceConfigured } from '@/lib/directory-database';
import { getDirectoryBusinesses, getDirectoryCategories } from '@/lib/directory';
import { getBusinessLeadCounts, getRecentBusinessInquiries } from '@/lib/business-leads';
import { getAdminListingPlans } from '@/lib/listing-plans';
import { AdminListingPlansPanel } from '@/components/directory/AdminListingPlansPanel';
import { AdminAutoApprovedClaimsPanel } from '@/components/directory/AdminAutoApprovedClaimsPanel';
import { AdminAdvertiseInquiriesPanel } from '@/components/directory/AdminAdvertiseInquiriesPanel';
import { getRecentAdvertiseInquiries } from '@/lib/advertise-inquiries';
import { AdminBusinessDetailsEditor } from '@/components/directory/AdminBusinessDetailsEditor';
import {
  getModerationReportsSnapshot,
  getAutoApprovedClaims,
  getPendingBusinessClaimsSnapshot,
} from '@/lib/directory-moderation';
import { withLocale } from '@/lib/routing';
import { reportReasonLabel, t } from '@/lib/i18n';
import type { Locale } from '@/lib/types';
import { bilingualDetailsOf, sectionContainer } from '@/views/site-page-shared';

export async function AdminPageView({ locale }: { locale: Locale }) {
  const [
    snapshot,
    pendingClaims,
    correctionQueue,
    directoryCategories,
    moderationReports,
    discoverAdminQueue,
    radarAdminSnapshot,
    adminLeadCounts,
    adminRecentInquiries,
    adminListingPlans,
    adminDirectoryBusinesses,
    adminAdvertiseInquiries,
    adminAutoApprovedClaims,
  ] = await Promise.all([
    Promise.resolve(getAdminSnapshot()),
    getPendingBusinessClaimsSnapshot().catch(() => null),
    getCorrectionQueue().catch(() => null),
    getDirectoryCategories(),
    getModerationReportsSnapshot().catch(() => null),
    getDiscoverAdminQueue(),
    getRadarAdminSnapshotAsync(),
    getBusinessLeadCounts({ limit: 100 }),
    getRecentBusinessInquiries({ limit: 20, failOnError: true }).catch(() => null),
    getAdminListingPlans(),
    getDirectoryBusinesses({}, { includeNonPublic: true, limit: 500 }),
    getRecentAdvertiseInquiries(20, { failOnError: true }).catch(() => null),
    getAutoApprovedClaims(20),
  ]);
  const discoverWriteEnabled = isDataServiceConfigured();
  const moderationQueueCount = moderationReports ? moderationReports.length + snapshot.flaggedPosts.length : null;
  const totalTrustItems = pendingClaims && correctionQueue && moderationQueueCount !== null
    ? pendingClaims.length + moderationQueueCount + correctionQueue.count
    : '—';
  const radarControlCount =
    radarAdminSnapshot.candidates.length + radarAdminSnapshot.articles.length + radarAdminSnapshot.sources.length;

  return sectionContainer(
    <div className="space-y-10 py-12">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="grid gap-8 xl:grid-cols-[1.15fr,0.85fr]">
          <div className="space-y-4">
            <div className="inline-flex items-center rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">
              {locale === 'zh' ? '營運首頁' : 'Operations home'}
            </div>
            <div className="space-y-3">
              <h1 className="text-4xl font-bold tracking-tight text-slate-900">
                {locale === 'zh' ? '管理與審核中心' : 'Admin and moderation center'}
              </h1>
              <p className="max-w-3xl text-base leading-7 text-slate-600">
                {locale === 'zh'
                  ? '把商家審核、內容風控與自動化工作台分成清楚區塊，讓日常營運先看重點，再深入處理。'
                  : 'The admin home now separates claims, moderation, and automation desks so daily operations start with priorities instead of a long mixed queue.'}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <a
              href="#admin-trust"
              className="rounded-2xl border border-slate-200 bg-slate-50 p-4 transition-colors hover:border-brand-300 hover:bg-white"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                {locale === 'zh' ? '信任與審核' : 'Trust and moderation'}
              </p>
              <p className="mt-2 text-3xl font-bold text-slate-900">{totalTrustItems}</p>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                {locale === 'zh'
                  ? '認領、資料更正、檢舉與待處理內容'
                  : 'Claims, corrections, reports, and flagged content'}
              </p>
            </a>
            <a
              href={withLocale(locale, '/admin/inbox')}
              className="rounded-2xl border border-slate-200 bg-slate-50 p-4 transition-colors hover:border-brand-300 hover:bg-white"
            >
              <p className="font-semibold text-slate-900">{locale === 'zh' ? '管理員收件匣' : 'Staff inbox'}</p>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {locale === 'zh'
                  ? '查看聯絡留言、廣告詢問和商家詢價，並追蹤未確認的郵件通知。'
                  : 'Find older messages, advertising requests and listing inquiries. Check for missing email notifications.'}
              </p>
            </a>
            <a
              href="#admin-automation"
              className="rounded-2xl border border-slate-200 bg-slate-50 p-4 transition-colors hover:border-brand-300 hover:bg-white"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                {locale === 'zh' ? '自動化工作台' : 'Automation desks'}
              </p>
              <p className="mt-2 text-3xl font-bold text-slate-900">{radarControlCount}</p>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                {locale === 'zh'
                  ? 'Radar 與 Discover Arizona'
                  : 'Radar and Discover Arizona controls'}
              </p>
            </a>
            <a
              href="#admin-analytics"
              className="rounded-2xl border border-slate-200 bg-slate-50 p-4 transition-colors hover:border-brand-300 hover:bg-white"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                {locale === 'zh' ? '平台訊號' : 'Platform signals'}
              </p>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                {Object.keys(snapshot.analytics).length}
              </p>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                {locale === 'zh'
                  ? '近期事件追蹤與互動統計'
                  : 'Recent event tracking and interaction stats'}
              </p>
            </a>
          </div>
        </div>
      </div>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 text-slate-500">
          <ShieldAlert className="h-4 w-4" />
          <span className="text-sm font-semibold uppercase tracking-[0.18em]">
            {locale === 'zh' ? '信任與審核' : 'Trust and moderation'}
          </span>
        </div>
        <h2 className="mt-3 text-2xl font-bold text-slate-900">
          {locale === 'zh' ? '先處理需要人工判斷的項目' : 'Start with human-review items'}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          {locale === 'zh'
            ? '把商家認領、檢舉與被標記內容放在同一個工作區塊，先做最影響平台信任的決策。'
            : 'Keep claims, reports, and flagged content together so the highest-trust decisions are handled first.'}
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-slate-500">
              <FileWarning className="h-4 w-4" />
              <span className="text-sm font-semibold">{locale === 'zh' ? '檢舉案件' : 'Reports'}</span>
            </div>
            <p className="mt-3 text-4xl font-bold text-slate-900">{moderationReports?.length ?? '—'}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-slate-500">
              <ShieldAlert className="h-4 w-4" />
              <span className="text-sm font-semibold">{locale === 'zh' ? '待處理認領' : 'Pending claims'}</span>
            </div>
            <p className="mt-3 text-4xl font-bold text-slate-900">{pendingClaims?.length ?? '—'}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-slate-500">
              <CalendarDays className="h-4 w-4" />
              <span className="text-sm font-semibold">{locale === 'zh' ? '待處理貼文' : 'Flagged posts'}</span>
            </div>
            <p className="mt-3 text-4xl font-bold text-slate-900">{snapshot.flaggedPosts.length}</p>
          </div>
        </div>
      </section>

      <section id="admin-trust" className="space-y-4">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-slate-900">
            {locale === 'zh' ? '信任與審核工作區' : 'Trust and moderation workspace'}
          </h2>
          <p className="max-w-3xl text-sm leading-6 text-slate-600">
            {locale === 'zh'
              ? '左邊集中處理商家認領，右邊看檢舉與被標記內容，讓決策路徑更清楚。'
              : 'Claims stay on the left and moderation reports stay on the right so review work follows one clear path.'}
          </p>
        </div>

        <BusinessCorrectionsPanel queue={correctionQueue} locale={locale} />
        <div className="grid gap-8 xl:grid-cols-[0.9fr,1.1fr]">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-xl font-bold text-slate-900">
                {locale === 'zh' ? '待處理認領' : 'Pending claims'}
              </h3>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                {pendingClaims?.length ?? '—'}
              </span>
            </div>
            <div className="mt-5">
              {pendingClaims === null ? (
                <p role="status">{locale === 'zh' ? '目前無法載入認領申請。' : 'The claim queue is unavailable.'}</p>
              ) : pendingClaims.length === 0 ? (
                <EmptyState
                  title={locale === 'zh' ? '目前沒有新的認領申請' : 'No pending claims right now'}
                  description={
                    locale === 'zh'
                      ? '新的認領進來後會在這裡顯示。'
                      : 'New claim requests will appear here once submitted.'
                  }
                />
              ) : (
                <div className="max-h-[48rem] space-y-4 overflow-y-auto pr-1">
                  {pendingClaims.map((claim) => (
                    <div key={claim.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <p className="font-semibold text-slate-900">{claim.claimantName}</p>
                      <p className="text-sm text-slate-600">{claim.email}</p>
                      <p className="mt-2 text-xs uppercase tracking-[0.18em] text-brand-600">
                        {claim.businessName}
                        {claim.city ? ` · ${claim.city}` : ''}
                      </p>
                      {claim.category ? (
                        <p className="mt-2 text-sm text-slate-500">
                          {locale === 'zh' ? '分類' : 'Category'}: {claim.category}
                        </p>
                      ) : null}
                      <BusinessClaimApprovalCard
                        categories={directoryCategories}
                        claim={claim}
                        locale={locale}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-xl font-bold text-slate-900">
                {locale === 'zh' ? '檢舉與內容佇列' : 'Reports and content queue'}
              </h3>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                {moderationQueueCount ?? '—'}
              </span>
            </div>
            <div className="mt-5">
              {moderationReports === null ? (
                <p role="status">{locale === 'zh' ? '目前無法載入檢舉。' : 'The report queue is unavailable.'}</p>
              ) : null}
              {moderationReports?.length === 0 && snapshot.flaggedPosts.length === 0 ? (
                <EmptyState
                  title={locale === 'zh' ? '目前沒有待審核內容' : 'No moderation items at the moment'}
                  description={
                    locale === 'zh'
                      ? '當貼文被檢舉或達到自動隱藏門檻時，會在這裡集中。'
                      : 'When posts are reported or cross an auto-hide threshold, they will queue up here.'
                  }
                />
              ) : (
                <div className="max-h-[48rem] space-y-4 overflow-y-auto pr-1">
                  {snapshot.flaggedPosts.map((post) => (
                    <div key={post.slug} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-semibold text-slate-900">{t(post.title, locale)}</p>
                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                          {post.reportCount} {locale === 'zh' ? '則回報' : 'reports'}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-slate-600">{t(post.excerpt, locale)}</p>
                    </div>
                  ))}
                  {moderationReports?.map((report) => (
                    <div key={report.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                      <p className="font-semibold text-slate-900">{report.entitySlug}</p>
                      <p className="mt-2 text-sm text-slate-600">{reportReasonLabel(report.reason, locale)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <AdminAutoApprovedClaimsPanel claims={adminAutoApprovedClaims} locale={locale} />

      <AdminAdvertiseInquiriesPanel inquiries={adminAdvertiseInquiries} locale={locale} />

      <AdminLeadOverview counts={adminLeadCounts} inquiries={adminRecentInquiries} locale={locale} />

      <AdminListingPlansPanel plans={adminListingPlans} locale={locale} />

      <AdminBusinessDetailsEditor
        locale={locale}
        listings={[...adminDirectoryBusinesses]
          .sort((left, right) => left.name.en.localeCompare(right.name.en))
          .map((business) => ({
            slug: business.slug,
            name: business.name.zh && business.name.zh !== business.name.en
              ? `${business.name.en} ${business.name.zh}`
              : business.name.en,
            categorySlug: business.categorySlug,
            city: business.city,
            details: bilingualDetailsOf(business),
          }))}
      />

      <section id="admin-automation" className="space-y-4">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-slate-900">
            {locale === 'zh' ? '自動化工作台' : 'Automation desks'}
          </h2>
          <p className="max-w-3xl text-sm leading-6 text-slate-600">
            {locale === 'zh'
              ? '把高密度操作面板收進可展開區塊，平常先看摘要，需要時再深入處理。'
              : 'The densest control surfaces now live inside collapsible desks so you can scan the summaries first and only open the heavy tools when needed.'}
          </p>
        </div>

        <details
          open
          className="group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm [&_summary::-webkit-details-marker]:hidden"
        >
          <summary className="list-none cursor-pointer p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">
                  Arizona News
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900">
                    {locale === 'zh' ? '即時 Radar 控制台' : 'Live Radar control desk'}
                  </h3>
                  <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
                    {locale === 'zh'
                      ? '看摘要、來源、候選內容與已上線內容，再決定要不要打開完整操作面板。'
                      : 'Review summary counts for sources, candidates, and live stories before opening the full operations desk.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                  {locale === 'zh'
                    ? `${radarAdminSnapshot.overview.publishedCount} 已發佈`
                    : `${radarAdminSnapshot.overview.publishedCount} published`}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                  {locale === 'zh'
                    ? `${radarAdminSnapshot.candidates.length} 候選內容`
                    : `${radarAdminSnapshot.candidates.length} candidates`}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                  {radarAdminSnapshot.overview.jobControl.paused
                    ? locale === 'zh'
                      ? '排程已暫停'
                      : 'Job paused'
                    : locale === 'zh'
                      ? '排程執行中'
                      : 'Job running'}
                </span>
              </div>
            </div>
          </summary>
          <div className="border-t border-slate-200 bg-slate-50 p-6">
            <RadarAdminPanel
              locale={locale}
              overview={radarAdminSnapshot.overview}
              sources={radarAdminSnapshot.sources}
              candidates={radarAdminSnapshot.candidates}
              articles={radarAdminSnapshot.articles}
              runs={radarAdminSnapshot.runs}
            />
          </div>
        </details>

        <details className="group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm [&_summary::-webkit-details-marker]:hidden">
          <summary className="list-none cursor-pointer p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">
                  Discover Arizona
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900">
                    {locale === 'zh' ? '短影音轉文章工作台' : 'Short-form discovery desk'}
                  </h3>
                  <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
                    {locale === 'zh'
                      ? '把候選影片、文章草稿與寫入能力放在可展開面板，減少主頁干擾。'
                      : 'Candidate videos, article drafting, and write controls now stay tucked into an expandable desk to keep the admin home calmer.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                  {locale === 'zh'
                    ? `${discoverAdminQueue.length} 筆佇列`
                    : `${discoverAdminQueue.length} queued`}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                  {discoverWriteEnabled
                    ? locale === 'zh'
                      ? '可寫入'
                      : 'Write enabled'
                    : locale === 'zh'
                      ? '唯讀'
                      : 'Read only'}
                </span>
              </div>
            </div>
          </summary>
          <div className="border-t border-slate-200 bg-slate-50 p-6">
            <DiscoverArizonaAdminPanel
              locale={locale}
              initialQueue={discoverAdminQueue}
              writeEnabled={discoverWriteEnabled}
            />
          </div>
        </details>
      </section>

      <section id="admin-analytics" className="space-y-4">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-slate-900">
            {locale === 'zh' ? '平台訊號' : 'Platform signals'}
          </h2>
          <p className="max-w-3xl text-sm leading-6 text-slate-600">
            {locale === 'zh'
              ? '把較低頻的事件追蹤放在最後，保留可見性，但不搶前面的營運注意力。'
              : 'Lower-frequency analytics stay visible at the end of the page without competing with the higher-priority operational work above.'}
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <h3 className="text-xl font-bold text-slate-900">
            {locale === 'zh' ? '目前事件追蹤' : 'Current event tracking'}
          </h3>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(snapshot.analytics).length === 0 ? (
              <p className="text-sm text-slate-500">
                {locale === 'zh'
                  ? '互動事件還沒有累積；點擊商家、指南與社群內容後，這裡會開始顯示。'
                  : 'Interaction events have not accumulated yet. Clicks from business, guide, and community surfaces will begin populating this area.'}
              </p>
            ) : (
              Object.entries(snapshot.analytics).map(([key, value]) => (
                <div key={key} className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-sm font-semibold text-slate-500">{key}</p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
