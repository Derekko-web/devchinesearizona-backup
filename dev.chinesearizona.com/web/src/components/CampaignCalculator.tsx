'use client';

import { useState } from 'react';

import { useFormReady } from '@/components/forms/useFormReady';
import type { Locale } from '@/lib/types';

function cents(raw: string) {
  const value = raw.trim();
  if (!/^(?:[0-9]{1,7}(?:\.[0-9]{1,2})?|\.[0-9]{1,2})$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

export function campaignBreakEven(margin: string, otherCosts: string) {
  const perSale = cents(margin);
  const costs = cents(otherCosts);
  if (!perSale || costs === null) return null;
  const total = 29900 + costs;
  const count = Math.ceil(total / perSale);
  return { count, remainder: count * perSale - total };
}

export function CampaignCalculator({ locale }: { locale: Locale }) {
  const zh = locale === 'zh';
  const ready = useFormReady();
  const [margin, setMargin] = useState('75');
  const [extra, setExtra] = useState('0');
  const result = campaignBreakEven(margin, extra);
  const inputStyle = 'mt-2 w-full rounded-lg border border-[#998e82] bg-white px-3 py-2 text-base tabular-nums text-[#292520] focus:outline-2 focus:outline-offset-2 focus:outline-[#1e5c52]';
  const number = new Intl.NumberFormat('en-US');
  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

  return (
    <section id="campaign-check" aria-labelledby="check-title" className="rounded-2xl bg-[#edf5ef] p-5 text-[#17493f] sm:p-8">
      <h2 id="check-title" className="text-[1.85rem] leading-tight font-semibold [font-family:var(--az-serif)]">
        {zh ? '要多賣幾筆才能回本？' : 'How many extra sales would cover it?'}
      </h2>
      <p className="mt-3 text-sm leading-6">
        {zh ? '試著改動範例數字。每筆成交請用折扣後的實收金額，減去材料、人力和其他直接成本。'
          : 'Try your own numbers. For each sale, subtract materials, labor, discounts and other direct costs from the price.'}
      </p>
      <noscript>{zh ? '請啟用 JavaScript 以重新試算。' : 'Enable JavaScript to change the example.'}</noscript>
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="flex flex-col justify-between text-sm font-semibold">
          {zh ? '每筆扣除成本後剩下的金額（美元）' : 'Amount left per sale ($)'}
          <input className={inputStyle} inputMode="decimal" autoComplete="off" disabled={!ready}
            value={margin} onChange={e => setMargin(e.target.value)} aria-invalid={!(cents(margin) ?? 0)} />
        </label>
        <label className="flex flex-col justify-between text-sm font-semibold">
          {zh ? '另計的推廣總費用（美元）' : 'Other campaign costs ($)'}
          <input className={inputStyle} inputMode="decimal" autoComplete="off" disabled={!ready}
            value={extra} onChange={e => setExtra(e.target.value)} aria-invalid={cents(extra) === null} />
        </label>
      </div>
      <div className="mt-5 border-t border-[#bdd2c4] pt-5" role="status" aria-atomic="true">
        {result ? (
          <>
            <p className="text-2xl font-bold tabular-nums">
              {zh ? '需新增 ' + number.format(result.count) + ' 筆成交'
                : number.format(result.count) + (result.count === 1 ? ' additional sale' : ' additional sales')}
            </p>
            <p className="mt-1 text-sm leading-6">
              {zh ? '扣除 299 美元服務費及其他推廣費後，剩下 ' + usd.format(result.remainder / 100) + '。'
                : usd.format(result.remainder / 100) + ' left after the $299 fee and other campaign costs.'}
            </p>
          </>
        ) : <p>{zh ? '每筆剩餘金額須大於零，推廣費用可為零。請輸入不含逗號的數字，整數最多七位，小數最多兩位。'
          : 'Enter a positive amount per sale and zero or more for costs. Use up to seven digits and two decimal places, without commas.'}</p>}
      </div>
      <p className="mt-4 text-sm leading-6">{zh
        ? '只計原本不會成交的訂單。若無法再接這麼多單，建議先不要付費。試算數字只留在此頁，不會隨表單送出。'
        : 'Count only sales you would otherwise miss. If you lack the capacity, skip the pilot. Your figures stay on this page and out of the inquiry.'}</p>
    </section>
  );
}
