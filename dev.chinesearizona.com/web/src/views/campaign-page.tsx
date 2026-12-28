import { ArrowDown } from 'lucide-react';
import Link from 'next/link';

import { CampaignCalculator } from '@/components/CampaignCalculator';
import { ContactMessageForm } from '@/components/forms/ContactMessageForm';
import { withLocale } from '@/lib/routing';
import type { Locale } from '@/lib/types';
import styles from './reader-extras.module.css';

export const campaignCopy = {
  en: {
    title: 'One offer in English and Traditional Chinese',
    description: 'We write a bilingual post for your business to share with its own customers. Start with a free break-even check before you decide.',
  },
  zh: {
    title: '用中英雙語介紹你的服務',
    description: '我們為你的商家撰寫英文與繁體中文貼文，讓你透過自己的管道與顧客分享。可先免費試算回本門檻，再決定是否委託。',
  },
};

export function CampaignPage({ locale }: { locale: Locale }) {
  const zh = locale === 'zh';
  const copy = campaignCopy[locale];
  const label = 'text-xs font-bold uppercase tracking-[.13em] text-brand-700';
  const link = 'font-semibold text-brand-700 underline underline-offset-4';
  return (
    <div className={styles.suggestion}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid items-start gap-8 py-5 lg:grid-cols-2 lg:gap-16 lg:py-10">
          <section>
            <p className={label}>{zh ? '亞利桑那州商家服務 · 單次 299 美元' : 'For Arizona businesses · $299 once'}</p>
            <h1 className="text-balance">{copy.title}</h1>
            <p className="mt-4 text-lg leading-8 text-[#51493f]">{copy.description}</p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              <a href="#campaign-inquiry" className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-brand-600 px-5 font-semibold text-white hover:bg-brand-700">
                {zh ? '免費諮詢' : 'Ask for a free check'} <ArrowDown size={17} aria-hidden="true" />
              </a>
              <a href="#sample-post" className={link}>{zh ? '看雙語範例' : 'See a sample'}</a>
            </div>
            <p className="mt-5 text-sm leading-6 text-[#5b5148]">{zh
              ? '一次付費，包含一篇雙語貼文、可列印的 QR Code 小卡、一次修改及 30 天成效回顧。無自動續約。'
              : 'The pilot includes one bilingual post, a printable QR card, one revision and a 30-day results review. No automatic renewal.'}</p>
          </section>
          <CampaignCalculator locale={locale} />
        </div>
        <section id="sample-post" className="my-6 border-y border-[#e7e1d8] py-8 sm:py-10">
          <h2 className={label}>{zh ? '範例文案 · 企業午餐外燴' : 'Sample post · Office catering'}</h2>
          <blockquote className="mt-4 grid gap-5 text-xl leading-relaxed [font-family:var(--az-serif)] sm:grid-cols-2 sm:gap-14 sm:text-2xl">
            <p lang="en">Ordering lunch for 20 in Mesa? Send us your date, headcount and budget per person. We’ll suggest a menu and confirm the delivery window.</p>
            <p lang="zh-Hant">要在梅薩幫 20 位同事訂午餐嗎？告訴我們日期、人數和每人預算，我們會推薦菜色，並和你確認送餐時段。</p>
          </blockquote>
        </section>
        <section id="campaign-inquiry" aria-labelledby="inquiry-title" className="grid gap-7 pt-4 lg:grid-cols-[2fr_3fr] lg:gap-16">
          <div className="space-y-4 leading-7 text-[#51493f]">
            <h2 id="inquiry-title" className="text-3xl leading-tight font-semibold text-[#292520] [font-family:var(--az-serif)]">
              {zh ? '你想推廣什麼？' : 'What would you like to promote?'}
            </h2>
            <p>{zh ? '請說明商家名稱、推廣項目、可接單的時段和發布管道。我們會先一起評估是否值得嘗試。留言免費，不會成立訂單。'
              : 'Tell us your business, offer, available dates and where you would share the post. We’ll help you check the numbers first. Asking is free and creates no order.'}</p>
            <p>{zh ? '由你發布文案並接受預訂。用專屬連結或代碼記錄已付款的訂單，和類似時段比較。只需提供統計數字，請勿傳送顧客資料。'
              : 'You publish the post and handle bookings. Use a distinct link or code to tally completed, paid orders and compare with a similar period. Share totals only. Keep customer details private.'}</p>
            <p className="text-sm leading-6">{zh ? '服務不含本站廣告或排名，也不保證流量或銷售。請勿提供付款資料。'
              : 'This service includes no directory ads or ranking changes. Traffic and sales are not guaranteed. Leave out payment details.'}</p>
            <div className="flex flex-wrap gap-x-5 text-sm">
              <Link className={link} href={withLocale(locale, '/privacy')}>{zh ? '隱私權政策' : 'Privacy policy'}</Link>
              <Link className={link} href={withLocale(locale, '/contact')}>{zh ? '其他問題' : 'General questions'}</Link>
            </div>
          </div>
          <ContactMessageForm locale={locale} intakeOnly campaign />
        </section>
      </div>
    </div>
  );
}
