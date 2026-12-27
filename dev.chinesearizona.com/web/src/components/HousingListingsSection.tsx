'use client';

import { ChevronDown, ChevronRight, Clock3, ExternalLink, Map as MapIcon } from 'lucide-react';
import { useState } from 'react';

import { EmptyState } from '@/components/EmptyState';
import { t } from '@/lib/i18n';
import type { HousingListing, HousingMetroGroup, HousingRegionSnapshot } from '@/lib/housing-types';
import type { Locale } from '@/lib/types';

type HousingListingsSectionProps = {
  locale: Locale;
  regions: HousingRegionSnapshot[];
};

const metroGroupOrder: HousingMetroGroup[] = ['central', 'east', 'southeast', 'west', 'foothills'];
const mapWidth = 720;
const mapHeight = 360;

const metroGroupAreas: Record<
  HousingMetroGroup,
  {
    path: string;
    fill: string;
    stroke: string;
  }
> = {
  west: {
    path: 'M42 77H261C289 77 310 100 304 128L265 313H35C20 313 8 301 12 286L45 96C48 85 56 77 42 77Z',
    fill: '#eef0df',
    stroke: '#c6c99f',
  },
  central: {
    path: 'M250 70H438C462 70 480 90 474 114L424 262C419 277 405 287 389 287H239C215 287 197 266 204 242L248 82C250 75 256 70 250 70Z',
    fill: '#f2e4cf',
    stroke: '#d7b98e',
  },
  east: {
    path: 'M410 122H566C590 122 608 143 603 166L566 294C562 310 548 321 532 321H390C368 321 351 302 356 280L394 145C397 132 407 122 410 122Z',
    fill: '#e6f0df',
    stroke: '#abc596',
  },
  southeast: {
    path: 'M526 169H665C689 169 706 191 700 214L668 330C664 346 650 356 633 356H507C484 356 467 335 474 312L512 190C515 178 524 169 526 169Z',
    fill: '#f2e8d8',
    stroke: '#d5b58c',
  },
  foothills: {
    path: 'M445 52H669C694 52 711 75 703 99L651 202C646 216 633 225 618 225H444C421 225 404 204 411 182L445 52Z',
    fill: '#e4eee5',
    stroke: '#9fbea8',
  },
};

const mapLabelOffsets: Record<string, { dx: number; dy: number; anchor?: 'start' | 'middle' | 'end' }> = {
  buckeye: { dx: 0, dy: 29, anchor: 'middle' },
  goodyear: { dx: -7, dy: -22, anchor: 'end' },
  avondale: { dx: 6, dy: 30 },
  surprise: { dx: -9, dy: -19, anchor: 'end' },
  peoria: { dx: 7, dy: -18 },
  glendale: { dx: -16, dy: 5, anchor: 'end' },
  phoenix: { dx: -18, dy: 6, anchor: 'end' },
  'paradise-valley': { dx: 0, dy: 30, anchor: 'middle' },
  scottsdale: { dx: 13, dy: -18 },
  tempe: { dx: -16, dy: 12, anchor: 'end' },
  chandler: { dx: -16, dy: 26, anchor: 'end' },
  mesa: { dx: 8, dy: 28 },
  gilbert: { dx: -6, dy: 30, anchor: 'middle' },
  'fountain-hills': { dx: 12, dy: -20 },
  'apache-junction': { dx: 10, dy: 29, anchor: 'middle' },
  'queen-creek': { dx: 14, dy: 24 },
};

function formatCurrency(value: number | undefined, locale: Locale): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return locale === 'zh' ? '查看房源' : 'See listing';
  }

  return new Intl.NumberFormat(locale === 'zh' ? 'zh-Hant' : 'en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatInteger(value: number | undefined, locale: Locale): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null;
  }

  return new Intl.NumberFormat(locale === 'zh' ? 'zh-Hant' : 'en-US', {
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPriceRange(
  range: HousingRegionSnapshot['samplePriceRange'],
  locale: Locale
): string | null {
  if (!range) {
    return null;
  }

  if (range.min === range.max) {
    return formatCurrency(range.min, locale);
  }

  return `${formatCurrency(range.min, locale)} - ${formatCurrency(range.max, locale)}`;
}

function groupLabel(group: HousingMetroGroup, locale: Locale): string {
  if (locale === 'zh') {
    switch (group) {
      case 'central':
        return '核心區';
      case 'east':
        return '東谷';
      case 'southeast':
        return '東南外圍';
      case 'west':
        return '西谷';
      case 'foothills':
        return '山麓高地';
    }
  }

  switch (group) {
    case 'central':
      return 'Core Cities';
    case 'east':
      return 'East Valley';
    case 'southeast':
      return 'Outer Southeast';
    case 'west':
      return 'West Valley';
    case 'foothills':
      return 'Foothills';
  }
}

function daysOnMarketLabel(value: number | undefined, locale: Locale): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null;
  }

  if (locale === 'zh') {
    return `上市 ${value} 天`;
  }

  return value === 1 ? '1 day on market' : `${value} days on market`;
}

function mapPoint(region: HousingRegionSnapshot): { x: number; y: number } {
  return {
    x: (region.mapPosition.x / 100) * mapWidth,
    y: (region.mapPosition.y / 100) * mapHeight,
  };
}

// The site a city search opens, named on its button so readers know they are
// leaving for another company's site (#624). Every city links to Redfin today.
function browseSiteName(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    return host === 'redfin.com' || host.endsWith('.redfin.com') ? 'Redfin' : host;
  } catch {
    return '';
  }
}

function citySearchLabel(region: HousingRegionSnapshot, locale: Locale): string {
  const site = browseSiteName(region.browseUrl);
  const city = t(region.title, locale);
  if (!site) {
    return locale === 'zh' ? `查看 ${city} 房源` : `See ${city} homes`;
  }

  return locale === 'zh' ? `在 ${site} 查看 ${city} 房源` : `See ${city} homes on ${site}`;
}

function NewTabNote({ locale }: { locale: Locale }) {
  return <span className="sr-only">{locale === 'zh' ? '（外部網站，另開新分頁）' : ' (external site, opens in a new tab)'}</span>;
}

function StaticHousingFallback({
  locale,
  selectedRegion,
}: {
  locale: Locale;
  selectedRegion: HousingRegionSnapshot;
}) {
  const site = browseSiteName(selectedRegion.browseUrl);
  return (
    <details className="group border-t border-[var(--az-line)] py-2">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-2 text-base font-semibold text-[var(--az-jade)]">
        {locale === 'zh' ? '先比較生活圈，再看房源' : 'Compare the area first, then look at homes'}
        <ChevronDown aria-hidden="true" className="size-5 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="grid gap-x-8 gap-y-4 py-4 text-[0.9375rem] leading-6 text-[#514b45] md:grid-cols-3">
        <p>{locale === 'zh'
          ? '在實際上下班和接送時間走一趟，確認學區與課後照顧安排。'
          : 'Try the commute at school pickup and work hours. Check school boundaries and after-school care.'}</p>
        <p>{locale === 'zh'
          ? '看看從家裡到超市、中文學校、診所和週末活動地點要多久。'
          : 'Check travel times to groceries, Chinese classes, healthcare and weekend activities.'}</p>
        <p>{locale === 'zh'
          ? '比較夏季電費、冷氣保養、社區管理費與保險。'
          : 'Compare summer electricity bills, air conditioning maintenance, HOA fees and insurance.'}</p>
      </div>
      {site ? (
        <p className="text-sm text-[var(--az-quiet)]">
          {locale === 'zh'
            ? `目前的房源與價格，請到 ${site} 的城市頁面查看。`
            : `See current homes and prices on the city's ${site} page.`}
        </p>
      ) : null}
      <a
        href={selectedRegion.browseUrl}
        target="_blank"
        rel="noreferrer"
        className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--az-jade)] underline-offset-4 hover:underline"
      >
        {citySearchLabel(selectedRegion, locale)}
        <ExternalLink className="size-4" aria-hidden="true" />
        <NewTabNote locale={locale} />
      </a>
    </details>
  );
}

function GreaterPhoenixMap({
  locale,
  regions,
  selectedRegion,
}: {
  locale: Locale;
  regions: HousingRegionSnapshot[];
  selectedRegion: HousingRegionSnapshot;
}) {
  const selectedGroup = selectedRegion.metroGroup;
  const orderedRegions = [...regions].sort((left, right) => {
    if (left.id === selectedRegion.id) {
      return 1;
    }
    if (right.id === selectedRegion.id) {
      return -1;
    }
    return 0;
  });
  return (
    <figure className="min-w-0">
      <svg
        role="img"
        aria-label={
          locale === 'zh'
            ? `大鳳凰城示意地圖，目前選取 ${t(selectedRegion.title, locale)}`
            : `Schematic Greater Phoenix map with ${t(selectedRegion.title, locale)} selected`
        }
        viewBox={`0 0 ${mapWidth} ${mapHeight}`}
        className="h-auto w-full rounded-2xl border border-[var(--az-line)]"
      >
        <title>
          {locale === 'zh'
            ? `大鳳凰城示意地圖：${t(selectedRegion.title, locale)}`
            : `Greater Phoenix schematic map: ${t(selectedRegion.title, locale)}`}
        </title>
        <rect width={mapWidth} height={mapHeight} fill="#fbf8f1" />
        {Array.from({ length: 12 }).map((_, index) => (
          <path
            key={`grid-x-${index}`}
            d={`M${40 + index * 56} 24V338`}
            stroke="#eadfce"
            strokeWidth="1"
            opacity="0.72"
          />
        ))}
        {Array.from({ length: 6 }).map((_, index) => (
          <path
            key={`grid-y-${index}`}
            d={`M24 ${54 + index * 48}H696`}
            stroke="#eadfce"
            strokeWidth="1"
            opacity="0.72"
          />
        ))}

        {metroGroupOrder.map((group) => {
          const area = metroGroupAreas[group];
          const active = group === selectedGroup;

          return (
            <path
              key={group}
              d={area.path}
              fill={area.fill}
              stroke={area.stroke}
              strokeWidth={active ? 2.4 : 1.4}
              opacity={active ? 0.8 : 0.36}
            />
          );
        })}

        {/* Open curves must remain unfilled, or they obscure the cities below. */}
        <g fill="none" strokeLinecap="round">
          {[
            'M36 206C134 197 210 205 301 193C396 181 480 169 682 171',
            'M265 42C265 122 261 184 260 323',
            'M252 146C334 102 410 88 497 105C570 119 626 151 691 199',
            'M336 247C403 240 457 235 518 248C581 262 632 292 689 322',
            'M372 63C401 109 423 153 437 222C446 264 447 298 448 333',
          ].map((path) => (
            <g key={path}>
              <path d={path} stroke="#b4c9c7" strokeWidth="11" opacity="0.8" />
              <path d={path} stroke="#fffdfa" strokeWidth="4" />
            </g>
          ))}
        </g>

        {[
          { label: 'I-10', x: 132, y: 201 },
          { label: 'I-17', x: 264, y: 88 },
          { label: '101', x: 327, y: 112 },
          { label: '202', x: 430, y: 239 },
          { label: 'US 60', x: 560, y: 173 },
        ].map((route) => (
          <g key={route.label}>
            <rect x={route.x - 23} y={route.y - 11} width="46" height="22" rx="6" fill="#fffaf3" stroke="#b9c7d6" />
            <text x={route.x} y={route.y + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill="#52687c">
              {route.label}
            </text>
          </g>
        ))}

        {orderedRegions.map((region) => {
          const point = mapPoint(region);
          const selected = region.id === selectedRegion.id;
          const inSelectedGroup = region.metroGroup === selectedGroup;
          const labelOffset = mapLabelOffsets[region.id] ?? { dx: 10, dy: -10 };
          const labelX = point.x + labelOffset.dx;
          const labelY = point.y + labelOffset.dy;

          return (
            <g key={region.id}>
              <circle
                cx={point.x}
                cy={point.y}
                r={selected ? 11 : inSelectedGroup ? 7 : 5}
                fill={selected ? '#b83b29' : inSelectedGroup ? '#1e5c52' : '#837d74'}
                stroke="#fffaf3"
                strokeWidth={selected ? 5 : 3}
              />
              {selected ? (
                <circle cx={point.x} cy={point.y} r="18" fill="none" stroke="#bb3d29" strokeWidth="1.5" opacity="0.35" />
              ) : null}
              <text
                x={labelX}
                y={labelY}
                textAnchor={labelOffset.anchor ?? 'start'}
                fontSize={selected ? 17 : 14}
                paintOrder="stroke"
                stroke="#fbf8f1"
                strokeWidth="4"
                strokeLinejoin="round"
                className={selected ? 'max-sm:text-[22px]' : inSelectedGroup ? 'max-sm:text-[18px]' : 'hidden sm:block'}
                fontWeight={selected || inSelectedGroup ? 700 : 600}
                fill={selected ? '#9b311f' : inSelectedGroup ? '#1e5c52' : '#625951'}
              >
                {t(region.title, locale)}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-3 text-sm leading-6 text-[var(--az-quiet)]">
        <span className="font-semibold text-[var(--az-jade)]">
          {locale === 'zh' ? '選取區域：' : 'Selected area · '}
          {groupLabel(selectedGroup, locale)}
        </span>
        <span className="mx-2" aria-hidden="true">·</span>
        {locale === 'zh'
          ? '此為示意圖，請用地圖服務確認實際通勤時間。'
          : 'Schematic map. Check actual drive times in a map app.'}
      </figcaption>
    </figure>
  );
}

function addressLine(listing: HousingListing): string {
  const cityState = [displayText(listing.city), displayText(listing.state)].filter(Boolean).join(', ');
  return [cityState, displayText(listing.zip)].filter(Boolean).join(' ');
}

function displayText(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }

  if (typeof value === 'number') {
    return String(value);
  }

  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const possibleKeys = ['streetLine', 'line', 'display', 'formatted', 'text', 'value', 'address'];

    for (const key of possibleKeys) {
      const nextValue = record[key];
      if (nextValue === value) {
        continue;
      }

      const text = displayText(nextValue);
      if (text) {
        return text;
      }
    }
  }

  return '';
}

function listingMeta(listing: HousingListing, locale: Locale): string {
  const bits = [
    typeof listing.beds === 'number' ? (locale === 'zh' ? `${listing.beds} 房` : `${listing.beds} bd`) : null,
    typeof listing.baths === 'number'
      ? locale === 'zh'
        ? `${listing.baths} 衛`
        : `${listing.baths} ba`
      : null,
    formatInteger(listing.squareFeet, locale)
      ? locale === 'zh'
        ? `${formatInteger(listing.squareFeet, locale)} 平方英尺`
        : `${formatInteger(listing.squareFeet, locale)} sqft`
      : null,
  ].filter((item): item is string => Boolean(item));

  return bits.join(' • ');
}

function ListingRow({
  listing,
  locale,
}: {
  listing: HousingListing;
  locale: Locale;
}) {
  const meta = listingMeta(listing, locale);
  const daysOnMarket = daysOnMarketLabel(listing.daysOnMarket, locale);

  return (
    <a
      href={listing.listingUrl}
      target="_blank"
      rel="noreferrer"
      className="group flex items-start justify-between gap-4 border-t border-[#e0d0bd] py-4 transition-colors hover:bg-[#fff7ec]"
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-lg font-semibold text-[#2b1f18]">{formatCurrency(listing.price, locale)}</span>
          {listing.status ? (
            <span className="bg-[#f1e4d6] px-2 py-0.5 text-[11px] font-semibold text-[#765c4a]">
              {listing.status}
            </span>
          ) : null}
        </div>
        <p className="truncate text-sm font-medium text-[#3a2a21]">{displayText(listing.address)}</p>
        <p className="truncate text-xs text-[#806c5f]">{addressLine(listing)}</p>
        <div className="flex flex-wrap gap-2 text-xs text-[#806c5f]">
          {meta ? <span>{meta}</span> : null}
          {daysOnMarket ? <span>{daysOnMarket}</span> : null}
        </div>
      </div>

      <span className="inline-flex items-center gap-1 self-center whitespace-nowrap text-sm font-semibold text-brand-700">
        {locale === 'zh' ? '打開' : 'Open'}
        <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </a>
  );
}

function FeaturedListing({
  listing,
  locale,
}: {
  listing: HousingListing;
  locale: Locale;
}) {
  const meta = listingMeta(listing, locale);
  const daysOnMarket = daysOnMarketLabel(listing.daysOnMarket, locale);
  const pricePerSquareFoot = formatInteger(listing.pricePerSquareFoot, locale);
  const lotSize = formatInteger(listing.lotSize, locale);
  const yearBuilt = formatInteger(listing.yearBuilt, locale);

  return (
    <div className="border-y border-[#decbb8] py-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-3xl font-semibold text-[#2b1f18] [font-family:var(--font-display)]">
            {formatCurrency(listing.price, locale)}
          </p>
          <p className="mt-2 text-base font-semibold text-[#3a2a21]">{displayText(listing.address)}</p>
          <p className="mt-1 text-sm text-[#806c5f]">{addressLine(listing)}</p>
        </div>
        {listing.status ? (
          <span className="bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
            {listing.status}
          </span>
        ) : null}
      </div>

      {meta ? <p className="mt-4 text-sm font-medium text-[#5d493c]">{meta}</p> : null}

      <div className="mt-4 flex flex-wrap gap-2 text-xs text-[#806c5f]">
        {daysOnMarket ? (
          <span className="inline-flex items-center gap-1 bg-[#f1e4d6] px-2.5 py-1">
            <Clock3 className="h-3.5 w-3.5" />
            {daysOnMarket}
          </span>
        ) : null}
        {pricePerSquareFoot ? (
          <span className="bg-[#f1e4d6] px-2.5 py-1">
            {locale === 'zh' ? `${pricePerSquareFoot} / 平方英尺` : `${pricePerSquareFoot} / sqft`}
          </span>
        ) : null}
        {lotSize ? (
          <span className="bg-[#f1e4d6] px-2.5 py-1">
            {locale === 'zh' ? `地坪 ${lotSize}` : `Lot ${lotSize}`}
          </span>
        ) : null}
        {yearBuilt ? (
          <span className="bg-[#f1e4d6] px-2.5 py-1">
            {locale === 'zh' ? `${yearBuilt} 年建` : `Built ${yearBuilt}`}
          </span>
        ) : null}
        {listing.isNewConstruction ? (
          <span className="bg-[#f1e4d6] px-2.5 py-1">
            {locale === 'zh' ? '新建案' : 'New construction'}
          </span>
        ) : null}
      </div>

      <a
        href={listing.listingUrl}
        target="_blank"
        rel="noreferrer"
        className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brand-700 hover:text-brand-800"
      >
        {locale === 'zh' ? '查看完整房源' : 'Open full listing'}
        <ExternalLink className="h-4 w-4" />
      </a>
    </div>
  );
}

export function HousingListingsSection({ locale, regions }: HousingListingsSectionProps) {
  const initialRegion = regions.find((region) => region.id === 'chandler') ?? regions[0] ?? null;
  const [selectedRegionId, setSelectedRegionId] = useState(initialRegion?.id ?? '');

  if (!initialRegion) {
    return null;
  }

  const selectedRegion = regions.find((region) => region.id === selectedRegionId) ?? initialRegion;
  const selectedGroup = selectedRegion.metroGroup;
  const availableGroups = metroGroupOrder.filter((group) =>
    regions.some((region) => region.metroGroup === group)
  );
  const liveListingsEnabled = regions.some((region) => region.listingsMode === 'live');
  const hasListings = liveListingsEnabled && regions.some((region) => region.listings.length > 0);
  const featuredListing = selectedRegion.listings[0];
  const secondaryListings = selectedRegion.listings.slice(1);
  const priceRange = formatPriceRange(selectedRegion.samplePriceRange, locale);
  const averageDays = daysOnMarketLabel(selectedRegion.averageDaysOnMarket, locale);

  const zh = locale === 'zh';
  const selectClass = 'mt-2 min-h-11 w-full min-w-0 rounded-xl border border-[#c8c0b6] bg-white px-3 text-base font-medium text-[var(--az-ink)]';
  return (
    <section className="space-y-6">
      <div>
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-[var(--az-jade)]">
          <MapIcon className="size-5" aria-hidden="true" />
          {zh ? '大鳳凰城地圖' : 'Greater Phoenix map'}
        </p>
        <h2>{zh ? '比較大鳳凰城落腳區' : 'Compare Greater Phoenix neighborhoods'}</h2>
      </div>
      <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-12">
        <div className="min-w-0">
          <div className="grid gap-3 min-[460px]:grid-cols-2">
            <label className="min-w-0 text-sm font-semibold">
              {zh ? '區域' : 'Area'}
              <select
                value={selectedGroup}
                className={selectClass}
                onChange={(event) => {
                  const next = regions.find((region) => region.metroGroup === event.target.value);
                  if (next) setSelectedRegionId(next.id);
                }}
              >
                {availableGroups.map((group) => (
                  <option key={group} value={group}>{groupLabel(group, locale)}</option>
                ))}
              </select>
            </label>
            <label className="min-w-0 text-sm font-semibold">
              {zh ? '城市' : 'City'}
              <select
                value={selectedRegion.id}
                className={selectClass}
                onChange={(event) => setSelectedRegionId(event.target.value)}
              >
                {availableGroups.map((group) => (
                  <optgroup key={group} label={groupLabel(group, locale)}>
                    {regions.filter((region) => region.metroGroup === group).map((region) => (
                      <option key={region.id} value={region.id}>{t(region.title, locale)}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-6" aria-live="polite" aria-atomic="true">
            <h3>{t(selectedRegion.title, locale)}</h3>
            <p className="mt-2 leading-7 text-[var(--az-quiet)]">{t(selectedRegion.description, locale)}</p>
          </div>
          <a
            href={selectedRegion.browseUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--az-jade)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#14493f]"
          >
            {citySearchLabel(selectedRegion, locale)}
            <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
            <NewTabNote locale={locale} />
          </a>
        </div>
        <GreaterPhoenixMap locale={locale} regions={regions} selectedRegion={selectedRegion} />
      </div>

      {liveListingsEnabled ? (
        <>
          <p className="border-t border-[var(--az-line)] pt-5 text-sm text-[var(--az-quiet)]">
            {zh ? '房源資料來自 Redfin / ARMLS' : 'Listings from Redfin / ARMLS'}
          </p>
          <dl className="flex flex-wrap gap-x-10 gap-y-4">
            <div>
              <dt>{zh ? '顯示房源' : 'Listings shown'}</dt>
              <dd className="mt-1 text-xl font-semibold">{selectedRegion.listings.length}</dd>
            </div>
            {priceRange ? (
              <div>
                <dt>{zh ? '樣本價格帶' : 'Sample range'}</dt>
                <dd className="mt-1 text-xl font-semibold">{priceRange}</dd>
              </div>
            ) : null}
            {averageDays ? (
              <div>
                <dt>{zh ? '市場節奏' : 'Market pace'}</dt>
                <dd className="mt-1 text-xl font-semibold">{averageDays}</dd>
              </div>
            ) : null}
          </dl>
          {hasListings && selectedRegion.error ? (
            <EmptyState
              title={zh ? '這個城市目前無法取得即時房源' : 'Live listings are unavailable for this city right now'}
              description={zh ? '請前往城市房源頁面查看最新結果。' : 'Open the city link above for current listings.'}
            />
          ) : featuredListing ? (
            <div className="grid gap-6 lg:grid-cols-2">
              <FeaturedListing listing={featuredListing} locale={locale} />
              {secondaryListings.length > 0 ? (
                <div>
                  <h3>{zh ? '快速比較清單' : 'Quick comparison list'}</h3>
                  {secondaryListings.map((listing) => (
                    <ListingRow key={listing.id} listing={listing} locale={locale} />
                  ))}
                </div>
              ) : null}
            </div>
          ) : hasListings ? (
            <EmptyState
              title={zh ? '這個城市目前沒有可顯示的房源' : 'There are no listings to show for this city yet'}
              description={zh ? '請前往城市房源頁面查看最新結果。' : 'Open the city link above for current listings.'}
            />
          ) : null}
        </>
      ) : (
        <StaticHousingFallback locale={locale} selectedRegion={selectedRegion} />
      )}

      {liveListingsEnabled && !hasListings ? (
        <EmptyState
          title={locale === 'zh' ? '目前暫時抓不到公開房源' : 'Live housing listings are temporarily unavailable'}
          description={
            locale === 'zh'
              ? '請前往上方連結查看最新房源，或稍後再試。'
              : 'Open the city link above for current listings or try again later.'
          }
        />
      ) : null}
    </section>
  );
}
