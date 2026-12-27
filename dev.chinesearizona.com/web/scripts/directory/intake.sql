-- Offline rehearsal on an empty directory. Never run against an existing
-- installation. This imports no accounts, claim data, plans or contact emails.
\set ON_ERROR_STOP on
begin;
lock public.businesses in share row exclusive mode;
do $$
begin
  if exists (select 1 from public.businesses) or exists (select 1 from public.profiles)
    or exists (select 1 from auth.users) then
    raise exception 'This rehearsal requires an empty directory and empty auth schema';
  end if;
end $$;
create temporary table staging_json(line_no bigint generated always as identity, line text) on commit drop;
\copy staging_json(line) from pstdin with (format csv, delimiter E'\x01', quote E'\x02')
create temporary table source_export on commit drop as
  select string_agg(line, E'\n' order by line_no)::jsonb as doc from staging_json;
do $$
declare payload jsonb;
begin
  select doc into payload from source_export;
  if jsonb_typeof(payload) is distinct from 'object'
     or payload - array['version','generatedAt','listings','suppressedSlugs'] <> '{}'::jsonb
     or payload->'version' is distinct from '1'::jsonb
     or octet_length(payload::text) > 16777216
     or (payload ? 'suppressedSlugs' and jsonb_typeof(payload->'suppressedSlugs') <> 'array')
     or exists (select from jsonb_array_elements_text(payload->'suppressedSlugs') as h(slug)
       where coalesce(slug,'') !~ '^[a-z0-9]+(-[a-z0-9]+)*$')
     or jsonb_typeof(payload->'listings') is distinct from 'array'
     or coalesce(jsonb_array_length(payload->'listings'),0) = 0
     or coalesce(payload->>'generatedAt','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]{1,6})?(Z|[+-][0-9]{2}:[0-9]{2})$'
     or (payload->>'generatedAt')::timestamptz not between now() - interval '30 days' and now() + interval '5 minutes' then
    raise exception 'The reviewed export is missing, empty, invalid or expired';
  end if;
end $$;
create temporary table intake on commit drop as
  select r, c.id as category_id from source_export s
  cross join lateral jsonb_array_elements(s.doc->'listings') v(r)
  left join public.business_categories c on c.slug = r->>'category_slug'
  where not (coalesce(s.doc->'suppressedSlugs','[]'::jsonb) ? (r->>'slug'));
do $$
begin
  if not exists (select 1 from intake) or exists (
    select from intake where category_id is null or r->>'status' is distinct from 'live'
      or coalesce(btrim(r->>'name_en'),'') = ''
      or coalesce(btrim(r->>'city'),'') = ''
      or coalesce(r->>'verification_state','') not in ('editor_verified','unverified')
      or r->>'last_updated' is null
      or coalesce(r->>'slug','') !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
      or r->>'slug' in (
        '81-hong-kong-cafe-tucson', 'asian-garden-express-glendale',
        'bao-chow-tempe', 'bido-cafe',
        'chang-s-chinese-buffet-glendale', 'chili-rush-mesa',
        'china-magic-noodle-house-chandler', 'china-village-phoenix',
        'diamond-chinese-restaurant-phoenix', 'fu-jing-funding-llc-mesa',
        'kwan-s-sampan-restaurant-mesa', 'nan-zhou-hand-drawn-noodle-house-mesa',
        'ramen-hood-chandler', 'szechuan-chinese-glendale',
        'tipsy-chicken-mesa', 'yu-tian-xia-hot-pot-mesa'
      )
      or r - array[
        'slug','name_en','name_zh_tw','short_description_en','short_description_zh_tw','description_en',
        'description_zh_tw','city','region','address','service_area_text','phone','website','menu_url',
        'services_json','languages','profession','search_aliases','price_range','hours_json','lat','lng',
        'last_updated','status','verification_state','accepts_wechat_pay','accepts_alipay',
        'chinese_menu_or_forms','newcomer_friendly','category_slug'
      ] <> '{}'::jsonb
      or r::text ~ '[^[:space:]@"<>]+@[^[:space:]@"<>]+[.][^[:space:]@"<>]+'
      or exists (
        select from unnest(array['website','menu_url']) k
        where nullif(r->>k, '') is not null and
          (r->>k !~* '^https?://[^[:space:]/@]+' or r->>k ~* '^https?://[^/]*@' or r->>k ~ '[[:cntrl:]]')
      )
      or exists (
        select from unnest(array['languages','search_aliases','services_json','hours_json']) k,
          lateral jsonb_array_elements(coalesce(nullif(r->k,'null'::jsonb),'[]'::jsonb)) valueset(v)
        where not (
          (k <> 'hours_json' and jsonb_typeof(v) = 'string') or
          (k in ('services_json','hours_json') and jsonb_typeof(v) = 'object' and
            (v - case when k = 'hours_json' then array['label','value'] else array['en','zh'] end) = '{}'::jsonb
            and not exists (select from jsonb_each(case when jsonb_typeof(v) = 'object' then v else '{}'::jsonb end) e
              where jsonb_typeof(e.value) not in ('string','null')))
        )
      )
      or (r->>'lat')::numeric not between -90 and 90
      or (r->>'lng')::numeric not between -180 and 180
  ) then
    raise exception 'Unapproved record, category, URL or editorial hold';
  end if;
end $$;
insert into public.businesses (
  slug,category_id,name_en,name_zh_tw,short_description_en,short_description_zh_tw,
  description_en,description_zh_tw,city,region,address,service_area_text,phone,website,menu_url,
  services_json,languages,profession,search_aliases,price_range,hours_json,lat,lng,last_updated,
  status,verification_state,accepts_wechat_pay,accepts_alipay,chinese_menu_or_forms,newcomer_friendly,
  verified,bilingual
)
select b.slug,i.category_id,b.name_en,b.name_zh_tw,coalesce(b.short_description_en,b.name_en),
  b.short_description_zh_tw,coalesce(b.description_en,b.short_description_en,b.name_en),b.description_zh_tw,
  b.city,coalesce(b.region,'Arizona'),b.address,b.service_area_text,b.phone,b.website,b.menu_url,
  coalesce(b.services_json,'[]'::jsonb),coalesce(b.languages,'{}'),b.profession,coalesce(b.search_aliases,'{}'),
  b.price_range,coalesce(b.hours_json,'[]'::jsonb),b.lat,b.lng,b.last_updated,'live',b.verification_state,
  coalesce(b.accepts_wechat_pay,false),coalesce(b.accepts_alipay,false),coalesce(b.chinese_menu_or_forms,false),
  coalesce(b.newcomer_friendly,false),b.verification_state <> 'unverified',
  coalesce(b.languages && array['Mandarin','Cantonese','Taiwanese','Chinese'],false)
from intake i cross join lateral jsonb_populate_record(null::public.businesses,i.r) b;
commit;
