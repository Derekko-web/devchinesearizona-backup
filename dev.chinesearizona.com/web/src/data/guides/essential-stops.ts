import type { LocalizedText } from '@/lib/types';

// The guide supplies editorial context and source links only. Contact details,
// names and public visibility are always resolved from the directory.
type StopNote = {
  city: string;
  category: string;
  street?: RegExp;
  headline: LocalizedText;
  note: LocalizedText;
  source: LocalizedText;
  url: string;
};

export const stopNotes: Record<string, StopNote> = {
  'bobby-yang-dds-phoenix': {
    city: 'Phoenix', category: 'medical', street: /1515\b.*Bethany Home/i,
    headline: { en: 'For children', zh: '兒童牙科' },
    note: {
      en: 'The pediatric dentist’s profile lists Mandarin. Ask when he sees children at the Bethany Home Road office, since the practice has several branches.',
      zh: '醫師介紹列出國語看診服務。這家診所有多個據點，預約時請指明 Bethany Home 路分院，並確認醫師看診時間。',
    },
    source: { en: 'Dentist profile', zh: '醫師介紹' },
    url: 'https://www.mykidzdentist.com/provider/bobby-yang-dds',
  },
  'api-dental-group-phoenix': {
    city: 'Phoenix', category: 'medical',
    headline: { en: 'General inquiries', zh: '一般牙科諮詢' },
    note: {
      en: 'The office advertises Mandarin and Cantonese. Its ad and the federal registry give different street numbers. Call to confirm the entrance, patient age range and your exact dental plan.',
      zh: '診所廣告列出國語與粵語服務。廣告與聯邦登記資料的門牌號碼不一致，請先致電確認入口、收診年齡與牙科保險方案。',
    },
    source: { en: 'Practice advertisement', zh: '診所廣告' },
    url: 'https://www.nextweeklyaz.com/azyellowpage',
  },
  'az-hope-chinese-school-chandler': {
    city: 'Chandler', category: 'education', street: /2626\b.*Pecos/i,
    headline: { en: 'Saturday · Simplified', zh: '週六 · 簡體字' },
    note: {
      en: 'Choose from Pinyin, bilingual and grade-level classes on the Pecos Campus of Chandler-Gilbert Community College. Times depend on the course. Check the IRN or CHO building assignment.',
      zh: '在錢德勒－吉爾伯特社區學院 Pecos 校區上課，有拼音、雙語與分年級課程。各班時間不同，請確認在 IRN 或 CHO 哪一棟上課。',
    },
    source: { en: 'Course schedule', zh: '各班課表' },
    url: 'https://www.azhopechineseschool.org/course',
  },
  'chinese-linguistic-school-of-phoenix-mesa': {
    city: 'Mesa', category: 'education', street: /1833\b.*Southern/i,
    headline: { en: 'Sunday · Traditional', zh: '週日 · 繁體字' },
    note: {
      en: 'Classes meet in Mesa, despite the Phoenix name. The usual time is 1:30–3:30 p.m. at Mesa Community College, buildings AS and SC. Ask about Zhuyin, Pinyin or a conversation class.',
      zh: '校名雖有「鳳凰城」，上課地點卻在梅薩社區大學 AS 與 SC 大樓。通常為下午 1 點半至 3 點半。可先詢問注音、拼音或會話班。',
    },
    source: { en: 'School calendar', zh: '學校行事曆' },
    url: 'https://clsphoenix.org/calendar-1',
  },
  'happy-bao-s-mesa': {
    city: 'Mesa', category: 'dining', street: /\b66\b.*Dobson.*\b112\b/i,
    headline: { en: 'Dumplings · Suite 112', zh: '手工麵點 · 112 室' },
    note: {
      en: 'Look for xiao long bao (小籠包), pan-fried buns (生煎包) or beef noodle soup (牛肉麵). Ask about the filling and broth before ordering.',
      zh: '想吃麵點可以看小籠包、豬肉生煎包或牛肉麵。點餐前可先詢問內餡與湯底的食材。',
    },
    source: { en: 'Food menu', zh: '餐點菜單' },
    url: 'https://happybaos.com/mesa-happy-bao-s-food-menu',
  },
  'mekong-palace-mesa': {
    city: 'Mesa', category: 'dining', street: /\b66\b.*Dobson.*\b120\b/i,
    headline: { en: 'Dim sum · Suite 120', zh: '港式點心 · 120 室' },
    note: {
      en: 'For a shared lunch, look for shrimp dumplings (蝦餃), shu mai (燒賣) and barbecue pork buns (叉燒包). Check when dim sum service ends.',
      zh: '多人用餐可一起分享蝦餃、燒賣與叉燒包。請先確認當天點心供應到幾點。',
    },
    source: { en: 'Dim sum menu', zh: '點心菜單' },
    url: 'https://mekongpalace.com/food-menu',
  },
  'mekong-supermarket-mesa': {
    city: 'Mesa', category: 'shopping', street: /\b66\b.*Dobson/i,
    headline: { en: 'Last stop · Groceries', zh: '最後一站 · 採買' },
    note: {
      en: 'Pick up produce, seafood and pantry items after lunch. The plaza publishes center hours. Check the supermarket’s own hours separately.',
      zh: '吃完午餐再去買蔬果、海鮮與乾貨。廣場公布的是商場營業時間，超市的營業時間請另外確認。',
    },
    source: { en: 'Store directory', zh: '商店名錄' },
    url: 'https://mekongplaza.com/stores-1',
  },
};
