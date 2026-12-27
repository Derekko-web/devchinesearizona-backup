import type { MetricAction, MetricRow } from '@/lib/directory-metrics';
import type { Locale } from '@/lib/types';

type Counts = Partial<Record<MetricAction, number>>;
function group(rows: MetricRow[], label: (row: MetricRow) => string) {
  const groups = new Map<string, Counts>();
  for (const row of rows) {
    const key = label(row);
    const counts = groups.get(key) ?? {};
    counts[row.action] = (counts[row.action] ?? 0) + row.total;
    groups.set(key, counts);
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b));
}

function resultViews(counts: Counts) {
  return (counts.search_hits ?? 0) + (counts.search_empty ?? 0) + (counts.filter_hits ?? 0) + (counts.filter_empty ?? 0);
}

export function searchViewTotal(rows: MetricRow[] | null) {
  return rows?.reduce((total, row) => total + resultViews({ [row.action]: row.total }), 0) ?? '—';
}

function breakdown(counts: Counts) {
  const empty = (counts.search_empty ?? 0) + (counts.filter_empty ?? 0);
  const views = resultViews(counts);
  return [
    counts.tagged_landing ?? 0, views, empty, views ? Math.round(empty * 100 / views) + '%' : '—',
    counts.directory_click ?? 0, counts.call_tap ?? 0, counts.directions_tap ?? 0,
    counts.website_tap ?? 0, counts.inquiry_saved ?? 0,
  ];
}

export function DirectoryMetricsPanel({ rows, locale }: { rows: MetricRow[] | null; locale: Locale }) {
  const zh = locale === 'zh';
  const headings = zh
    ? ['標記到訪', '查詢', '零結果', '零結果率', '商家點擊', '電話', '路線', '網站', '已存詢價']
    : ['Tagged arrivals', 'Searches', 'No results', 'Empty rate', 'Listing taps', 'Call', 'Directions', 'Website', 'Saved inquiries'];
  const totals = group(rows ?? [], () => 'all')[0]?.[1] ?? {};
  const bySource = group(rows ?? [], (row) => row.source === 'untagged' ? (zh ? '未標記' : 'Untagged')
    : row.campaign === 'none' ? row.source : row.source + ' / ' + row.campaign);
  const byLanguage = group(rows ?? [], (row) => row.locale === 'zh' ? '中文' : 'English');
  const tables = [
    { heading: zh ? '頁面語言' : 'Page language', values: byLanguage },
    { heading: zh ? '來源與活動' : 'Source and campaign', values: bySource },
  ];

  return (
    <section id="admin-analytics" className="min-w-0 space-y-4">
      <h2 className="text-2xl font-bold text-slate-900">{zh ? '本月目錄使用情況' : 'Directory activity this month'}</h2>
      {!rows ? (
        <p role="status">{zh ? '目前無法取得統計資料。' : 'Activity reporting is unavailable.'}</p>
      ) : !rows.length ? (
        <p>{zh ? '本月尚未記錄任何活動。' : 'No activity recorded this month.'}</p>
      ) : (
        <>
          <p className="max-w-3xl text-sm leading-6 text-slate-600">
            {zh
              ? '依亞利桑那時間統計。查詢只計入已顯示的搜尋或篩選結果首頁。電話、路線與網站是去重後的點擊。詢價以收件匣儲存成功為準。'
              : 'Arizona time. Searches count visible first pages of results, including filter-only views. Call, Directions and Website count deduplicated taps. Saved inquiries count messages accepted by the inbox.'}
          </p>
          {tables.map(({ heading, values }) => (
            <div key={heading} className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4">
              <table className="w-full whitespace-nowrap text-right text-sm tabular-nums">
                <caption className="mb-3 text-left text-base font-semibold text-slate-900">{heading}</caption>
                <thead className="text-xs text-slate-600">
                  <tr>
                    <th scope="col" className="text-left">{heading}</th>
                    {headings.map((h) => <th scope="col" className="px-2 py-2" key={h}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {values.map(([label, counts]) => (
                    <tr key={label} className="border-t border-slate-100">
                      <th scope="row" className="py-2 pr-4 text-left font-medium">{label}</th>
                      {breakdown(counts).map((value, i) => <td className="px-2" key={headings[i]}>{value}</td>)}
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t font-semibold">
                  <tr>
                    <th scope="row" className="pt-2 text-left">{zh ? '合計' : 'Total'}</th>
                    {breakdown(totals).map((value, i) => <td className="px-2 pt-2" key={headings[i]}>{value}</td>)}
                  </tr>
                </tfoot>
              </table>
            </div>
          ))}
          <p className="max-w-3xl text-sm leading-6 text-slate-600">
            {zh
              ? '標記來源在同一分頁有效 30 分鐘。未啟用統計或連線中斷時，部分活動不會計入。請以各商家的收件匣為準。'
              : 'A tagged arrival starts a 30-minute attribution window in one tab. Privacy settings and connection failures can reduce these counts. Use each listing’s inbox for its complete inquiry history.'}
          </p>
          <p className="text-sm text-slate-600">
            {zh ? '只用篩選條件' : 'Filter-only searches'} { (totals.filter_hits ?? 0) + (totals.filter_empty ?? 0) }
            {' · '}{zh ? '指南點擊' : 'Guide taps'} {totals.guide_click ?? 0}
            {' · '}{zh ? '社群點擊' : 'Community taps'} {totals.community_click ?? 0}
            {' · '}{zh ? '申請點擊' : 'Claim taps'} {totals.claim_click ?? 0}
            {' · '}{zh ? '新增或認領申請' : 'Add or claim requests'} {totals.claim_submission ?? 0}
            {' · '}{zh ? '檢舉' : 'Reports'} {totals.report_submission ?? 0}
          </p>
        </>
      )}
    </section>
  );
}
