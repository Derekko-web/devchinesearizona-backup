'use client';

import Link from 'next/link';
import { ChevronDown, RotateCcw, Search } from 'lucide-react';
import { useState, type ComponentProps } from 'react';

import { DirectoryFilterDisclosure } from '@/components/DirectoryFilterDisclosure';
import { paymentFilterOptions, paymentLabels, spokenLanguageOptions, type PaymentFilter } from '@/lib/business-bilingual';
import { languageLabel } from '@/lib/i18n';
import { withLocale } from '@/lib/routing';
import type { BusinessCategory, Locale, SortOption } from '@/lib/types';

type DirectoryFiltersProps = {
  locale: Locale;
  categories: BusinessCategory[];
  cities: string[];
  mappedCities?: readonly string[];
  payments?: readonly PaymentFilter[];
  readOnly?: boolean;
  // City → name shown in this locale (Chinese names on Chinese pages).
  cityLabels?: Record<string, string>;
  values: {
    q?: string;
    city?: string;
    category?: string;
    language?: string;
    payment?: PaymentFilter;
    sort?: SortOption;
  };
};

type SelectFieldProps = Pick<ComponentProps<'select'>, 'value' | 'defaultValue' | 'onChange' | 'aria-describedby'> & {
  id: string;
  label: string;
  name: string;
  children: React.ReactNode;
};

function SelectField({ id, label, name, children, ...selection }: SelectFieldProps) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-[#47362d]">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          name={name}
          {...selection}
          className="w-full appearance-none rounded-[14px] border border-[#dfd0c0] bg-[#fffdfa] px-3 py-2.5 pr-9 text-base leading-5 sm:text-sm text-[#58463a] shadow-[0_12px_28px_-24px_rgba(72,49,27,0.5)] outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9a8575]" />
      </div>
    </div>
  );
}

export function DirectoryFilters({
  locale,
  categories,
  cities,
  mappedCities,
  cityLabels = {},
  payments = paymentFilterOptions,
  readOnly = false,
  values,
}: DirectoryFiltersProps) {
  const resetHref = withLocale(locale, '/business');
  const [city, setCity] = useState(values.city ?? '');
  const hasPins = (name: string) => Boolean(name) &&
    (mappedCities === undefined || mappedCities.some((entry) => entry.toLowerCase() === name.trim().toLowerCase()));
  const canOrderByMap = hasPins(city);
  const [sort, setSort] = useState<string>(
    values.sort === 'distance' && !canOrderByMap ? 'featured' : values.sort ?? 'featured'
  );
  const mapHint = city && !canOrderByMap
    ? locale === 'zh' ? '這個城市目前沒有商家座標。' : 'No map coordinates for this city yet.'
    : sort === 'distance'
      ? locale === 'zh' ? '依符合條件的地點中心排序，不使用您的位置。' : 'Uses the center of matching locations. Your location stays private.'
      : undefined;
  // Keep an explicit payment in a saved URL visible and removable, even if
  // the last business offering it has since left the directory.
  const paymentChoices = paymentFilterOptions.filter((option) => payments.includes(option) || option === values.payment);

  // The badge on the phone's Filters button counts the folded-away filters, not the keyword.
  const panelFilterCount =
    [values.city, values.category, values.language, values.payment].filter(Boolean).length +
    (values.sort && values.sort !== 'featured' ? 1 : 0);
  const hasActiveFilters = panelFilterCount > 0 || Boolean(values.q?.trim());

  // One form for the whole page (#600): the keyword box, then city, category,
  // language, payment and sort. Phones fold the filters behind a button.
  return (
    <form
      action={resetHref}
      method="get"
      role="search"
      aria-label={locale === 'zh' ? '搜尋商家' : 'Search businesses'}
      className="rounded-[22px] border border-[#e1d0bd] bg-[#fffaf3] p-3 shadow-[0_24px_54px_-48px_rgba(72,49,27,0.48)] sm:p-4"
    >
      <DirectoryFilterDisclosure
        label={locale === 'zh' ? '篩選' : 'Filters'}
        activeCount={panelFilterCount}
        panelClassName={paymentChoices.length
          ? 'mt-3 grid-cols-2 gap-3 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto] lg:items-end'
          : 'mt-3 grid-cols-2 gap-3 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-end'}
        searchField={
          <div className="flex min-w-0 flex-1 items-center rounded-[14px] border border-[#dfd0c0] bg-[#fffdfa] px-0.5 shadow-[0_12px_28px_-24px_rgba(72,49,27,0.5)] focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100 sm:px-3">
            <Search className="hidden h-4 w-4 shrink-0 text-[#9a8575] sm:block" aria-hidden="true" />
            <label htmlFor="q" className="sr-only">
              {locale === 'zh' ? '搜尋關鍵字' : 'Search'}
            </label>
            <input
              id="q"
              name="q"
              type="search"
              defaultValue={values.q}
              enterKeyHint="search"
              placeholder={locale === 'zh' ? '例：國語牙醫' : 'Mandarin dentist'}
              className="w-full min-w-0 bg-transparent px-2.5 py-2.5 text-base text-[#58463a] outline-none placeholder:text-[#79665a] sm:text-sm"
            />
          </div>
        }
        submitButton={
          <button
            type="submit"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-[14px] bg-brand-600 px-3 text-sm sm:px-4 font-semibold text-white shadow-[0_18px_36px_-26px_rgba(187,61,41,0.9)] transition-colors hover:bg-brand-700"
          >
            <Search className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">{locale === 'zh' ? '搜尋' : 'Search'}</span>
          </button>
        }
        panel={
          <>
            <SelectField
              id="city"
              name="city"
              label={locale === 'zh' ? '城市' : 'City'}
              value={city}
              onChange={(event) => {
                const selected = event.currentTarget.value;
                setCity(selected);
                if (!hasPins(selected) && sort === 'distance') setSort('featured');
              }}
            >
              <option value="">{locale === 'zh' ? '不限城市' : 'Any city'}</option>
              {values.city && !cities.includes(values.city) ? <option value={values.city}>{values.city}</option> : null}
              {cities.map((city) => (
                <option key={city} value={city}>
                  {cityLabels[city] ?? city}
                </option>
              ))}
            </SelectField>

            <SelectField
              id="category"
              name="category"
              label={locale === 'zh' ? '分類' : 'Category'}
              defaultValue={values.category ?? ''}
            >
              <option value="">{locale === 'zh' ? '不限分類' : 'Any category'}</option>
              {values.category && !categories.some((category) => category.slug === values.category) ? (
                <option value={values.category}>{values.category}</option>
              ) : null}
              {categories.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.name[locale]}
                </option>
              ))}
            </SelectField>

            <SelectField
              id="language"
              name="language"
              label={locale === 'zh' ? '語言' : 'Language'}
              defaultValue={values.language ?? ''}
            >
              <option value="">{locale === 'zh' ? '不限語言' : 'Any language'}</option>
              {spokenLanguageOptions
                .filter((language) => language !== 'English' || values.language === language)
                .map((language) => (
                  <option key={language} value={language}>
                    {language === 'Chinese'
                      ? locale === 'zh'
                        ? '中文資訊或服務'
                        : 'Chinese information or service'
                      : languageLabel(language, locale)}
                  </option>
                ))}
            </SelectField>

            {paymentChoices.length > 0 && (
              <SelectField
                id="payment"
                name="payment"
                label={locale === 'zh' ? '付款方式' : 'Payment'}
                defaultValue={values.payment ?? ''}
              >
                <option value="">{locale === 'zh' ? '不限付款方式' : 'Any payment'}</option>
                {paymentChoices.map((payment) => (
                  <option key={payment} value={payment}>
                    {locale === 'zh' ? paymentLabels[payment].zh : paymentLabels[payment].en}
                  </option>
                ))}
              </SelectField>
            )}

            <div className="space-y-2">
              <SelectField
                id="sort"
                name="sort"
                label={locale === 'zh' ? '排序' : 'Sort'}
                value={sort}
                aria-describedby={mapHint ? 'directory-map-hint' : undefined}
                onChange={(event) => setSort(event.currentTarget.value)}
              >
                <option value="featured">
                  {values.q?.trim()
                    ? locale === 'zh' ? '最符合搜尋' : 'Best match'
                    : readOnly
                      ? locale === 'zh' ? '預設排序' : 'Default order'
                      : locale === 'zh' ? '贊助優先' : 'Sponsored first'}
                </option>
                <option value="alphabetical">{locale === 'zh' ? '依字母排序' : 'A-Z'}</option>
                <option value="distance" disabled={!canOrderByMap}>
                  {locale === 'zh'
                    ? city ? '有座標優先' : '有座標優先（先選城市）'
                    : city ? 'Mapped first' : 'Mapped first (choose city)'}
                </option>
                <option value="newest">{locale === 'zh' ? '最近更新' : 'Newest'}</option>
              </SelectField>
              {mapHint ? (
                <p id="directory-map-hint" className="text-xs leading-5 text-[#6d584c]">
                  {mapHint}
                </p>
              ) : null}
            </div>

            {/* Phones get their own Apply button at the end of the folded panel;
            from lg up the Search button above submits everything. */}
            <div className="col-span-2 flex items-center gap-2 lg:col-span-1">
              <button
                type="submit"
                className="inline-flex min-w-0 flex-1 items-center justify-center rounded-[14px] bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 lg:hidden"
              >
                {locale === 'zh' ? '套用篩選' : 'Apply filters'}
              </button>
              <Link
                href={resetHref}
                className={[
                  'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[14px] border px-3 py-2.5 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200',
                  hasActiveFilters
                    ? 'border-brand-200 bg-brand-50 text-brand-900 hover:border-brand-300 hover:bg-brand-100'
                    : 'border-[#dfd0c0] bg-[#fffdfa] text-[#6f5a4b] hover:border-[#d3bda7] hover:text-[#30231c]',
                ].join(' ')}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {locale === 'zh' ? '清除篩選' : 'Clear filters'}
              </Link>
            </div>
          </>
        }
      />
    </form>
  );
}
