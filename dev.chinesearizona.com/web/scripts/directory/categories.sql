insert into public.business_categories (slug,name_en,name_zh_tw,description_en,description_zh_tw,icon) values
  ('real-estate', 'Real Estate', '房地產', 'Housing, home buying, mortgages, and relocation support.', '房屋買賣、貸款與搬遷安家服務。', 'home'),
  ('medical', 'Medical', '醫療保健', 'Primary care, specialists, urgent care, and family health support.', '家庭醫師、專科、急診與健康支援。', 'heart'),
  ('legal-finance', 'Legal & Finance', '法律財務', 'Immigration, tax, business setup, and financial planning.', '移民、報稅、公司設立與財務規劃。', 'scale'),
  ('dining', 'Dining', '餐廳美食', 'Restaurants, bakeries, bubble tea, and grocery anchors.', '餐廳、小吃、手搖飲與亞洲超市。', 'utensils'),
  ('shopping', 'Shopping', '購物零售', 'Markets, bookstores, gifts, everyday retail, and plaza shopping anchors.', '超市、書店、禮品店、日常零售與商場主力店。', 'briefcase'),
  ('beauty-wellness', 'Beauty & Wellness', '美容養生', 'Salons, massage, skincare, and personal wellness services.', '髮廊、按摩、保養與個人養生服務。', 'heart'),
  ('local-services', 'Local Services', '在地服務', 'Shipping, travel, print, and practical neighborhood support.', '寄件、旅遊、列印與日常社區支援服務。', 'wrench'),
  ('home-services', 'Home Services', '居家維修', 'HVAC, plumbing, electrical, and move-in repairs.', '冷氣、水電、修繕與入住前整理。', 'wrench'),
  ('moving', 'Moving & Relocation', '搬遷物流', 'Moving, settling in, and newcomer logistics.', '搬家、安家與新移居民支援。', 'truck'),
  ('education', 'Education', '教育學習', 'Schools, tutoring, language programs, and enrichment.', '學校、補習、中文教育與才藝課程。', 'graduation-cap'),
  ('faith-community', 'Faith & Community', '信仰社群', 'Churches, temples, fellowships, and community faith anchors.', '教會、寺院、團契與在地信仰社群據點。', 'users'),
  ('travel', 'Travel', '旅遊交通', 'Flights, ticketing support, airport planning, and long-haul family travel help.', '機票、機場動線、長途返鄉與家庭旅行支援。', 'plane'),
  ('jobs', 'Jobs & Career', '工作職涯', 'Career support, resume help, and newcomer hiring navigation.', '職涯支援、履歷協助與新居民求職指引。', 'briefcase')
on conflict (slug) do nothing;
