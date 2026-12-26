-- Run with psql -X -qAt -v ON_ERROR_STOP=1 under a read-only operator connection.
-- Write stdout to an owner-only temporary file OUTSIDE the website and Git.
-- Never export account IDs, claims, billing state, owner emails or notes.
with visible as (
  select b.slug, b.name_en, b.name_zh_tw, b.short_description_en, b.short_description_zh_tw,
    b.description_en, b.description_zh_tw, b.city, b.region, b.address, b.service_area_text,
    b.phone, b.website, b.menu_url, b.services_json, b.languages, b.profession, b.search_aliases,
    b.price_range, b.hours_json, b.lat, b.lng, b.last_updated, b.status, b.verification_state,
    b.accepts_wechat_pay, b.accepts_alipay, b.chinese_menu_or_forms, b.newcomer_friendly,
    c.slug as category_slug
  from public.businesses b
  join public.business_categories c on c.id = b.category_id
  where b.status = 'live'
    and b.slug not in (
      '81-hong-kong-cafe-tucson', 'asian-garden-express-glendale',
      'bao-chow-tempe', 'bido-cafe',
      'chang-s-chinese-buffet-glendale', 'chili-rush-mesa',
      'china-magic-noodle-house-chandler', 'china-village-phoenix',
      'diamond-chinese-restaurant-phoenix', 'fu-jing-funding-llc-mesa',
      'kwan-s-sampan-restaurant-mesa', 'nan-zhou-hand-drawn-noodle-house-mesa',
      'ramen-hood-chandler', 'szechuan-chinese-glendale',
      'tipsy-chicken-mesa', 'yu-tian-xia-hot-pot-mesa'
    )
)
select jsonb_build_object(
  'version', 1,
  'generatedAt', current_timestamp,
  'listings', jsonb_agg(to_jsonb(visible) order by slug)
) from visible;
