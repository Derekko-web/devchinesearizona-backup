import type { Locale } from '@/lib/types';
import { canServeArizonaOnlyContent } from '@/lib/arizona-only-routes';
import { publicContactEmail } from '@/lib/contact-email';
import { isPublicIntakeOnly } from '@/lib/directory-mode';
import { defaultSiteProfile, type SiteProfile } from '@/lib/site-config';

export const publisherPageSlugs = [
  'about',
  'contact',
  'privacy',
  'terms',
  'editorial-policy',
] as const;

export type PublisherPageSlug = (typeof publisherPageSlugs)[number];

export type PublisherPageSection = {
  heading: string;
  body: string[];
  bullets?: string[];
};

export type PublisherPageCopy = {
  slug: PublisherPageSlug;
  title: string;
  eyebrow: string;
  description: string;
  updatedLabel?: string;
  sections: PublisherPageSection[];
};

export function isPublisherPageSlug(value: string): value is PublisherPageSlug {
  return publisherPageSlugs.includes(value as PublisherPageSlug);
}

function copy(locale: Locale, en: string, zh: string): string {
  return locale === 'zh' ? zh : en;
}

// The labels a listing can carry today (#457, #552). Keep in step with
// src/lib/listing-trust.ts and the Sponsored / Featured badges.
function listingLabelBullets(locale: Locale): string[] {
  return [
    copy(
      locale,
      'Verified / 認證商家: the business owner claimed the listing and we approved the claim.',
      '認證商家（Verified）：業主已認領此商家頁面，並經我們審核通過。'
    ),
    copy(
      locale,
      'Listed from public sources / 資料來自公開來源: we put the listing together from public information; the owner has not confirmed it yet.',
      '資料來自公開來源（Listed from public sources）：此頁整理自公開資訊，尚未經業主確認。'
    ),
    copy(
      locale,
      'Sponsored / 贊助: a paid placement. It is always labeled.',
      '贊助（Sponsored）：付費版位，一律清楚標示。'
    ),
    copy(
      locale,
      'Featured / 精選: chosen by our editors. It is never sold.',
      '精選（Featured）：由編輯挑選，絕不販售。'
    ),
    copy(
      locale,
      'No star ratings or review counts: we will show ratings only from reviews collected on this site, and we do not collect reviews yet.',
      '不顯示星等或評論數：我們只會顯示本站收集的評論評分，目前尚未開放評論。'
    ),
  ];
}

// Keep the policy and its metadata aligned with the three forms available
// during local intake. Contact remains open for privacy requests.
function publicIntakePrivacy(locale: Locale, brandName: string): PublisherPageCopy {
  return {
    slug: 'privacy',
    title: copy(locale, 'Privacy Policy', '隱私權政策'),
    eyebrow: copy(locale, 'Directory and message privacy', '目錄與留言隱私'),
    description: copy(locale,
      `How ${brandName} handles contact messages, listing corrections and questions about businesses, and how to request a correction or removal.`,
      `${brandName} 如何處理聯絡留言、商家資料異動回報與商家詢問，以及如何申請更正或移除資料。`
    ),
    updatedLabel: copy(locale, 'Last updated December 27, 2026', '最後更新於 2026 年 12 月 27 日'),
    sections: [
      {
        heading: copy(locale, 'What the forms save', '表單儲存的資料'),
        body: [copy(locale,
          'The directory saves submissions privately for staff review. Submitting a form does not publish your message or guarantee a reply. We do not send you an automatic confirmation email.',
          '本站會將表單內容私下儲存，供工作人員審核。送出表單不會公開留言，本站也不保證回覆。你不會收到自動確認信。'
        )],
        bullets: [
          copy(locale,
            'The contact form saves your name, email or phone number, and message. We may publish verified business facts from a suggestion. Your personal reply details stay private.',
            '聯絡表單會儲存你的姓名、電子郵件或電話號碼，以及留言內容。經查證後，本站可能刊登你推薦的商家資訊。你的私人聯絡資料不會公開。'
          ),
          copy(locale,
            'A correction identifies the listing and the detail you flagged. We save its current value, your note and any public source link you include. Please leave out personal contact details.',
            '回報資料異動時，本站會儲存商家、回報欄位及其目前內容、你的說明和你提供的公開來源連結。請勿填寫私人聯絡資料。'
          ),
          copy(locale,
            'A question about a business includes the listing, your name, email, optional phone number and message. If owner access resumes, the approved owner of that listing may see your question and contact details.',
            '詢問商家資料時，本站會儲存商家、你的姓名、電子郵件、電話號碼（選填）和訊息。若日後恢復商家帳戶功能，該商家經核准的業主可能會看到你的問題與聯絡資料。'
          ),
        ],
      },
      {
        heading: copy(locale, 'How we use this information', '資料用途'),
        body: [
          copy(locale,
            'We may forward new submissions saved under this notice through Google to the directory owner’s private Gmail inbox for review and direct replies. This includes contact messages, advertising questions, business suggestions, listing inquiries and corrections. The email may include your name, email or phone number, full message or note, listing details and any links you provide.',
            '本說明生效後，本站可能將新儲存的聯絡留言、廣告問題、商家推薦、商家詢問及資料異動回報透過 Google 轉寄至本站負責人的私人 Gmail 信箱，供查閱及直接回覆。信中可能包含你的姓名、電子郵件地址或電話號碼、完整留言或說明、商家資料及你提供的連結。'
          ),
          copy(locale,
            'Staff can use your submission to check listing details or review your request. Contact messages and business questions also record the form page and language. We use network addresses to limit repeated submissions.',
            '工作人員可依據你提供的內容核對商家資料或審查請求。聯絡留言與商家詢問也會記錄表單所在頁面和語言。本站會根據網路位址限制重複送出表單。'
          ),
          copy(locale,
            'Our servers can log technical details such as the time of a request, network address, browser, page and search terms in the URL. We use these logs to keep the site running and investigate errors. Avoid putting private information in search boxes.',
            '伺服器可能記錄請求時間、網路位址、瀏覽器、頁面和網址中的搜尋字詞，供網站維護與錯誤排查。請勿在搜尋欄輸入私人資料。'
          ),
          copy(locale,
            'We retain existing account records, business claims and listing history to preserve account access and check ownership. Account access is currently paused.',
            '本站保留原有帳戶、商家認領及資料異動紀錄，以便日後恢復帳戶存取並核對商家所有權。目前暫停登入。'
          ),
          copy(locale,
            'Please leave out passwords, payment details, ID numbers and medical information. For urgent questions, contact the business directly.',
            '請勿填寫密碼、付款資料、證件號碼或醫療資訊。如有急事，請直接聯絡商家。'
          ),
        ],
      },
      {
        heading: copy(locale, 'Paused services', '暫停的服務'),
        body: [
          copy(locale,
            'Account registration, sign-in, self-service listings, ownership claims, advertising purchases and payments are paused. Directory search, tap and message counters and Google ads are also paused.',
            '目前暫停註冊、登入、自行刊登或認領商家、購買廣告及付款。商家目錄也暫停統計搜尋、點擊與留言次數，並暫停顯示 Google 廣告。'
          ),
          copy(locale,
            'Newsletter sign-ups and unsubscribe links are paused. You can use the contact form for a subscription request. Sending a message does not change your subscription automatically.',
            '目前暫停訂閱電子報及使用取消訂閱連結。你可以透過聯絡表單提出訂閱相關請求，送出留言不會自動變更訂閱狀態。'
          ),
        ],
      },
      {
        heading: copy(locale, 'Privacy requests', '隱私請求'),
        body: [copy(locale,
          'To request a correction or removal of personal information, send a message through the contact page. Describe what needs attention and include the public page URL if relevant.',
          '如要申請更正或移除個人資料，請透過聯絡頁留言並說明需要處理的內容。如有相關的公開頁面，請附上網址。'
        )],
      },
    ],
  };
}

export function getPublisherPageCopy(
  slug: PublisherPageSlug,
  locale: Locale,
  site: SiteProfile = defaultSiteProfile,
  paused = false
): PublisherPageCopy {
  const brandName = site.brandName;
  const regionName = site.regionName;
  const regionNameZh = site.regionNameZh;
  // The shared forms can be offline independently of the approved mailbox.
  const contactEmail = publicContactEmail(site);
  const updatedLabel = copy(locale, site.publisher.updatedLabel.en, site.publisher.updatedLabel.zh);

  if (slug === 'contact' && paused) {
    return {
      slug,
      title: copy(locale, `Contact ${brandName}`, `聯絡 ${brandName}`),
      eyebrow: copy(locale, 'Contact options', '聯絡方式'),
      description: copy(locale,
        'Messages are paused. The site cannot take new listings, claims or community submissions right now.',
        '目前暫停接收留言、商家登錄、認領申請與社群投稿。'
      ),
      sections: [
        {
          heading: copy(locale, 'Planning a visit?', '準備前往店家嗎？'),
          body: [copy(locale,
            'Call the business directly to check its address, hours and language support before you go.',
            '出發前，請直接致電商家確認地址、營業時間與服務語言。'
          )],
        },
        {
          heading: copy(locale, 'Corrections and privacy requests', '資料修正與隱私請求'),
          body: [contactEmail
            ? copy(locale, 'You can still email us at the address below.', '你仍可寄信至下方的電子郵件地址。')
            : copy(locale,
                'Save the public page URL and a short note about what needs changing. Return to this page when messages resume. The checklist below stays on your device.',
                '請先記下公開頁面的網址與需要修正之處，待恢復留言後再回到本頁。下方的清單只會儲存在你的裝置上。'
              )],
        },
      ],
    };
  }

  if (slug === 'about') {
    return {
      slug,
      title: copy(locale, `About ${brandName}`, `關於 ${brandName}`),
      eyebrow: copy(locale, 'Publisher Profile', '平台介紹'),
      description: copy(
        locale,
        `${brandName} is a bilingual guide, in English and Traditional Chinese, for Chinese-speaking residents, newcomers, students, and families in ${regionName}.`,
        `${brandName} 是以中文（繁體）與英文雙語呈現的在地指南，服務${regionNameZh}的華人居民、新移民、留學生與家庭。`
      ),
      sections: [
        {
          heading: copy(locale, 'What We Publish', '我們發布什麼'),
          body: [
            // Newcomer guides live on the Arizona site only.
            canServeArizonaOnlyContent(site)
              ? copy(
                  locale,
                  'A directory of local businesses and professionals, newcomer guides (housing, schools, health insurance, taxes and more), and community resources such as Chinese schools, churches, and clubs.',
                  '在地商家與專業人士目錄、新移民指南（住房、學校、健康保險、報稅等），以及中文學校、教會與社團等社群資源。'
                )
              : copy(
                  locale,
                  'A directory of local businesses and professionals, and community resources such as Chinese schools, churches, and clubs.',
                  '在地商家與專業人士目錄，以及中文學校、教會與社團等社群資源。'
                ),
            copy(
              locale,
              `The site is built for readers who need context, not just search results: where to find a Chinese school, how to compare neighborhoods, which local services support Mandarin speakers, and what ${regionName} updates matter to newcomer families.`,
              `這個網站是為需要脈絡的讀者而建，不只是搜尋結果：如何找中文學校、比較社區、尋找中文友善服務，以及哪些${regionNameZh}更新與新移民家庭有關。`
            ),
          ],
        },
        {
          heading: copy(locale, 'How Listings Are Labeled', '商家頁面的標示'),
          body: [
            copy(
              locale,
              "Most listings start from public information, such as the business's own website and map listings. Each listing page says where its information comes from.",
              '多數商家頁面一開始整理自公開資訊，例如商家自己的網站與地圖資料。每個商家頁面都會說明資料來源。'
            ),
          ],
          bullets: listingLabelBullets(locale),
        },
        {
          heading: copy(locale, 'Corrections and Claims', '修正與認領'),
          body: [
            paused ? copy(locale,
              'Listing changes and free ownership claims are paused. See Contact options for the current ways to request a correction.',
              '商家資料更新與免費認領暫停受理。請查看「聯絡方式」了解目前如何提出修正請求。'
            ) : copy(
              locale,
              'Owners can claim their listing for free to correct details and add photos. Anyone can report a mistake from the listing page or send us a message from the contact page.',
              '商家主理人可免費認領自己的頁面，更新資料並加入照片。任何人都可以在商家頁面回報錯誤，或透過聯絡頁留言給我們。'
            ),
          ],
        },
      ],
    };
  }

  if (slug === 'contact') {
    return {
      slug,
      title: copy(locale, `Contact ${brandName}`, `聯絡 ${brandName}`),
      eyebrow: copy(locale, 'Corrections, Listings, Partnerships', '修正、商家、合作'),
      description: copy(
        locale,
        'Use this page for editorial corrections, business listing updates, ownership claims, community submissions, and advertising questions.',
        '可透過本頁聯絡我們進行內容修正、商家資料更新、商家認領、社群投稿與廣告合作詢問。'
      ),
      sections: [
        contactEmail
          ? {
              heading: copy(locale, 'Email', '電子郵件'),
              body: [
                copy(
                  locale,
                  `For corrections, owner requests, privacy questions, and advertising inquiries, email ${contactEmail}.`,
                  `如需內容修正、商家主理人申請、隱私問題或廣告合作，請寄信至 ${contactEmail}。`
                ),
              ],
            }
          : {
              heading: copy(locale, 'Send Us a Message', '留言給我們'),
              body: [
                copy(
                  locale,
                  'For corrections, owner requests, privacy questions, and advertising inquiries, use the message form on this page. We reply using the email or phone number you leave.',
                  '如需內容修正、商家主理人申請、隱私問題或廣告合作，請使用本頁的留言表單，我們會透過你留下的 Email 或電話回覆。'
                ),
              ],
            },
        {
          heading: copy(locale, 'Business Listings', '商家資料'),
          body: [
            copy(
              locale,
              'Business owners can use the Add Business flow to submit a new listing or claim an existing page. Claims are reviewed before ownership tools are enabled.',
              '商家主理人可使用「新增商家」流程提交新商家或認領既有頁面。認領會先經過審核，再開放管理功能。'
            ),
          ],
          bullets: [
            copy(locale, 'Send the business name, city, website, and the change requested.', '請附上商家名稱、城市、網站與需要修正的內容。'),
            copy(locale, 'For urgent safety or identity issues, include enough context for review.', '如涉及安全或身份問題，請提供足夠脈絡供審核。'),
          ],
        },
        {
          heading: copy(locale, 'Community Submissions', '社群投稿'),
          body: [
            copy(
              locale,
              `Events, school updates, nonprofit announcements, and local resource tips are welcome when they are relevant to ${regionName} readers and can be checked by an editor.`,
              `歡迎提交與${regionNameZh}讀者相關且可供編輯核對的活動、學校更新、非營利公告與在地資源線索。`
            ),
          ],
        },
      ],
    };
  }

  if (slug === 'privacy') {
    if (!paused && site.key === 'arizona' && isPublicIntakeOnly()) return publicIntakePrivacy(locale, brandName);
    return {
      slug,
      title: copy(locale, 'Privacy Policy', '隱私權政策'),
      eyebrow: copy(locale, 'Data and Advertising Disclosure', '資料與廣告揭露'),
      description: copy(
        locale,
        `This policy explains what information ${brandName} collects, how it is used, and how advertising and analytics partners may process data.`,
        `本政策說明 ${brandName} 收集哪些資訊、如何使用，以及廣告與分析合作夥伴可能如何處理資料。`
      ),
      updatedLabel: site.key === 'arizona' ? copy(locale, 'Last updated December 25, 2026', '最後更新於 2026 年 12 月 25 日') : updatedLabel,
      sections: [
        {
          heading: copy(locale, 'Information We Collect', '我們收集的資訊'),
          body: [
            copy(
              locale,
              'We collect information that readers, account holders, business owners, and contributors provide directly, such as names, emails, profile details, listing details, claim notes, community posts, reports, and support requests.',
              '我們會收集讀者、帳號持有人、商家主理人與投稿者直接提供的資訊，例如姓名、電子郵件、個人資料、商家資訊、認領說明、社群內容、檢舉與支援請求。'
            ),
            copy(
              locale,
              'We may also collect basic technical information such as browser type, device information, IP-derived request data, pages visited, and interaction events needed for security, analytics, moderation, and site improvement.',
              '我們也可能收集基本技術資訊，例如瀏覽器類型、裝置資訊、由 IP 衍生的請求資料、瀏覽頁面與互動事件，用於安全、分析、審核與網站改善。'
            ),
            ...(site.key === 'arizona' ? [paused ? copy(locale,
              'Directory search, tap and message counters are paused while the directory is read-only.',
              '商家目錄目前僅供瀏覽，暫停統計查詢、點擊與留言次數。'
            ) : copy(
              locale,
              'Our directory counts searches with and without results, listing and contact button taps, and messages saved in the inbox. These counters omit your search words and message text. We use a daily code derived from the network address, listing and button to count repeat taps once. When you use a tagged link, this tab may remember its source and campaign labels for 30 minutes.',
              '商家目錄統計查詢是否有結果、商家與聯絡按鈕的點擊，以及存入收件匣的訊息數量。這些統計不含搜尋字詞和訊息內容。我們根據網路位址、商家和按鈕產生每日代碼，讓重複點擊只計一次。若你使用帶有標記的連結，這個分頁可能會記住來源和活動標籤 30 分鐘。'
            )] : []),
          ],
        },
        {
          heading: copy(locale, 'How We Use Information', '資料使用方式'),
          body: [
            copy(
              locale,
              'We use information to operate the site, maintain accounts, review business claims, publish and correct listings, moderate community submissions, prevent abuse, process marketplace or advertising transactions, and improve reader experience.',
              '我們使用資料來營運網站、維護帳號、審核商家認領、發布與修正商家資料、審核社群投稿、防止濫用、處理市集或廣告交易，以及改善讀者體驗。'
            ),
            paused ? copy(locale,
              'For existing newsletter subscriptions we keep the email address, language, sign-up page and consent time only to send the newsletter. We do not sell or share the list. Subscription changes are paused. Keep the original email and reopen its unsubscribe link when service resumes.',
              '我們保存現有訂戶的電子郵件地址、語言、訂閱頁面與同意時間，僅用於寄送電子報。我們不會出售或分享訂閱名單。目前暫停變更訂閱，請保留原信，待服務恢復後再點選信中的取消訂閱連結。'
            ) : copy(
              locale,
              'If you sign up for our newsletter, we keep your email address, language, the page you signed up from, and when you agreed, and use them only to send the newsletter. We do not sell or share the list. You can unsubscribe at any time.',
              '若你訂閱電子報，我們會保存你的電子郵件、語言、訂閱時所在的頁面與同意時間，僅用於寄送電子報。我們不會出售或分享訂閱名單，你可以隨時取消訂閱。'
            ),
          ],
        },
        {
          heading: copy(locale, 'Advertising and Google Services', '廣告與 Google 服務'),
          body: [
            copy(
              locale,
              `${brandName} may use Google AdSense and related Google products. Google and other third parties may use cookies, web beacons, IP addresses, advertising identifiers, or similar technologies to serve, measure, and personalize ads where permitted by law and user settings.`,
              `${brandName} 可能使用 Google AdSense 與相關 Google 產品。Google 與其他第三方可能依法律與使用者設定，使用 Cookie、網路信標、IP 位址、廣告識別碼或類似技術來投放、衡量與個人化廣告。`
            ),
            copy(
              locale,
              'You can learn how Google uses data from partner sites at https://policies.google.com/technologies/partner-sites.',
              '你可以在 https://policies.google.com/technologies/partner-sites 了解 Google 如何使用合作夥伴網站的資料。'
            ),
          ],
        },
        {
          heading: copy(locale, 'Sharing and Service Providers', '資料分享與服務供應商'),
          body: [
            copy(
              locale,
              'We use service providers for hosting, authentication, database storage, payments, moderation, analytics, and communications. We do not sell private account information. Public submissions, public profiles, and approved business listing details may appear on the site.',
              '我們會使用代管、驗證、資料庫、付款、審核、分析與通訊服務供應商。我們不出售私人帳號資訊。公開投稿、公開個人資料與核准的商家資訊可能會顯示在網站上。'
            ),
          ],
        },
        {
          heading: copy(locale, 'Choices and Requests', '選擇與請求'),
          body: [
            contactEmail
              ? copy(
                  locale,
                  `You may request correction or removal of personal information, business listing details, or community submissions by contacting ${contactEmail}. Some records may be retained when needed for security, legal compliance, dispute handling, or abuse prevention.`,
                  `你可以寄信至 ${contactEmail} 要求修正或移除個人資訊、商家資料或社群投稿。基於安全、法規遵循、爭議處理或防止濫用，部分紀錄可能會保留。`
                )
              : paused ? copy(locale,
                  'The online form for correcting or removing personal information, business details and community submissions is paused. Save the affected public URL privately and check Contact options for updates. Some records may be retained when needed for security, legal compliance, dispute handling, or abuse prevention.',
                  '申請修正或移除個人資訊、商家資料或社群投稿的線上服務暫停受理。請自行保存相關公開頁面的網址，並查看「聯絡方式」了解最新情況。基於安全、法規遵循、爭議處理或防止濫用，部分紀錄可能會保留。'
                ) : copy(
                  locale,
                  'You may request correction or removal of personal information, business listing details, or community submissions by sending us a message through the form on our contact page. Some records may be retained when needed for security, legal compliance, dispute handling, or abuse prevention.',
                  '你可以透過聯絡頁的留言表單，要求修正或移除個人資訊、商家資料或社群投稿。基於安全、法規遵循、爭議處理或防止濫用，部分紀錄可能會保留。'
                ),
          ],
        },
      ],
    };
  }

  if (slug === 'terms') {
    return {
      slug,
      title: copy(locale, 'Terms of Use', '使用條款'),
      eyebrow: copy(locale, 'Reader and Contributor Terms', '讀者與投稿者條款'),
      description: copy(
        locale,
        `These terms describe acceptable use of ${brandName}, directory information, community features, owner tools, and advertising surfaces.`,
        `本條款說明 ${brandName}、商家目錄、社群功能、商家工具與廣告版位的可接受使用方式。`
      ),
      updatedLabel,
      sections: [
        {
          heading: copy(locale, 'Use of the Site', '網站使用'),
          body: [
            copy(
              locale,
              `${brandName} provides local information, directory tools, community resources, and editorial content. The site is for general information and should not be treated as legal, medical, financial, immigration, tax, or professional advice.`,
              `${brandName} 提供在地資訊、商家工具、社群資源與編輯內容。網站內容僅供一般參考，不應視為法律、醫療、財務、移民、稅務或專業建議。`
            ),
          ],
        },
        {
          heading: copy(locale, 'Listings and Community Content', '商家與社群內容'),
          body: [
            copy(
              locale,
              'Business listings, event listings, posts, and resource pages may change. Readers should confirm hours, eligibility, prices, availability, safety, and official rules directly with the business, agency, or organizer before relying on them.',
              '商家資料、活動資訊、貼文與資源頁可能會變動。讀者在依賴資訊前，應直接向商家、機構或主辦方確認營業時間、資格、價格、可用性、安全與官方規則。'
            ),
          ],
        },
        {
          heading: copy(locale, 'Acceptable Conduct', '可接受行為'),
          body: [
            copy(
              locale,
              `Do not use ${brandName} to submit spam, impersonate another person or business, upload unlawful content, interfere with site security, scrape at unreasonable scale, or mislead readers.`,
              `請勿利用 ${brandName} 發送垃圾內容、冒充他人或商家、上傳違法內容、干擾網站安全、進行不合理規模的抓取，或誤導讀者。`
            ),
          ],
        },
        {
          heading: copy(locale, 'Advertising and Sponsored Material', '廣告與贊助內容'),
          body: [
            copy(
              locale,
              'Advertising, sponsored directory placement, and paid promotions must be distinguishable from editorial or verification decisions. We may reject or remove paid material that harms user trust or violates platform policies.',
              '廣告、贊助排序與付費推廣必須能與編輯或驗證決策區分。我們可拒絕或移除損害使用者信任或違反平台政策的付費內容。'
            ),
          ],
        },
      ],
    };
  }

  return {
    slug,
    title: copy(locale, 'Editorial Policy', '編輯政策'),
    eyebrow: copy(locale, 'Sources, Corrections, Advertising', '來源、修正、廣告'),
    description: copy(
      locale,
      `${brandName} keeps editorial choices, listing labels, sources, corrections, and paid placements separate.`,
      `${brandName} 會區分編輯選擇、商家標示、資料來源、內容修正與付費版位。`
    ),
    // This page changed after the date shared with privacy and terms (#552).
    updatedLabel: copy(locale, 'Last updated: November 29, 2026', '最後更新：2026 年 11 月 29 日'),
    sections: [
      {
        heading: copy(locale, 'Original Value', '原創價值'),
        body: [
          copy(
            locale,
            `Our editorial goal is to add ${regionName}-specific context for bilingual readers. When we reference outside sources, we summarize, explain, compare, translate, or organize information instead of simply copying it.`,
            `我們的編輯目標是為雙語讀者補充${regionNameZh}在地脈絡。引用外部來源時，我們會整理、說明、比較、翻譯或組織資訊，而不是單純複製。`
          ),
        ],
      },
      {
        heading: copy(locale, 'Source Handling', '來源處理'),
        body: [
          copy(
            locale,
            'Articles may use public agency pages, official announcements, business websites, community notices, licensed partner content, and locally reviewed directory data. Source links or source labels are included when they help readers verify the underlying information.',
            '文章可能使用政府公開頁面、官方公告、商家網站、社群通知、授權合作內容與在地審核的目錄資料。當來源連結或標籤有助讀者核對資訊時，我們會提供。'
          ),
        ],
      },
      {
        heading: copy(locale, 'Corrections', '內容修正'),
        body: [
          paused ? copy(locale,
            'We correct material errors when we can verify them. Save the page URL, the item to review and a reliable public source. See Contact options for availability.',
            '確認重大錯誤後，我們會進行修正。請保存頁面網址、需核對的內容與可靠的公開來源，並查看「聯絡方式」了解目前的受理情況。'
          ) : copy(
            locale,
            'We correct material errors when we can verify the issue. Send correction requests with the page URL, the specific item to review, and a reliable source or owner context.',
            '確認重大錯誤後，我們會進行修正。請在修正請求中附上頁面網址、需要審查的具體內容，以及可靠來源或商家主理人脈絡。'
          ),
        ],
      },
      {
        heading: copy(locale, 'Listing Labels', '商家標示'),
        body: [
          copy(
            locale,
            'Every label on a listing means one thing, and we show it only when it is true:',
            '商家頁面上的每個標示都只代表一件事，而且只在屬實時顯示：'
          ),
        ],
        bullets: listingLabelBullets(locale),
      },
      {
        heading: copy(locale, 'Advertising Separation', '廣告分離'),
        body: [
          copy(
            locale,
            'Paid placement can change where a sponsored listing appears, and it is always labeled Sponsored / 贊助. Paying does not make a business Verified or Featured, and it never adds, removes, or changes reviews or ratings.',
            '付費版位可能改變贊助商家的顯示位置，並一律標示「Sponsored / 贊助」。付費不會讓商家成為「認證商家」或「精選」，也不會新增、移除或改變任何評論或評分。'
          ),
        ],
      },
    ],
  };
}
