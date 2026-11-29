-- Odd facts on public listings (issue #559). Data only. One transaction.
-- Rollback: listing-fixes-2026-11-odd-facts-rollback.sql. Details: listing-fixes-2026-11-odd-facts.md.

begin;

-- 1. Asian American Journalists Association at ASU: whole description was "Cronkite". Its only source,
--    the Cronkite School's student clubs page, no longer lists the club (checked 2026-11-29), so nothing
--    confirms it is active. Taken off the public site the same way as the chains (status 'suppressed').
update public.businesses set status = 'suppressed', last_updated = now()
where status = 'live' and slug = 'asian-american-journalists-association-at-asu-phoenix';

-- 2. National and regional chains that are not Chinese or Taiwanese brands and have no Chinese-language
--    service on record, suppressed the same way as Panda Express. None is claimed or sponsored.
update public.businesses set status = 'suppressed', last_updated = now()
where status = 'live' and owner_profile_id is null and coalesce(sponsored, false) = false and slug in (
  'daiso-japan-chandler', 'daiso-japan-mesa', 'bbq-chicken-chandler', 'bbq-chiecken-mesa', 'kura-sushi-chandler', 'paris-baguette-mesa', 'h-mart-mesa', 'gen-korean-bbq-chandler', 'kickin-crab-mesa', 'lee-s-sandwiches-chandler', 'somisomi-chandler', 'two-hands-mesa', 'snowy-village-mesa', 'bambu-dessert-drink-chandler', 'name-brand-exchange-mesa');

-- 3. English-only tags: give the generic and plaza tags a Traditional Chinese version, and drop tags that
--    are a website's search keywords rather than a service (for example "tsing tao meza").
--    Only tags with no Chinese text are touched; order is kept.
create temporary table tag_zh (en text primary key, zh text not null) on commit drop;
insert into tag_zh (en, zh) values
  ('Dining and food stop', '餐飲美食'),
  ('Shopping and retail stop', '購物零售'),
  ('Beauty and wellness stop', '美容保健'),
  ('Finance and practical support', '財務與生活實務'),
  ('Health and medical support', '醫療保健'),
  ('Everyday local service', '日常在地服務'),
  ('Home and decor support', '居家與裝潢'),
  ('Phoenix', '鳳凰城'),
  ('Glendale', '格倫代爾'),
  ('Online Order', '線上點餐'),
  ('Restaurant', '餐廳'),
  ('Located in Mekong Plaza', '位於 Mekong Plaza'),
  ('Near Mekong Plaza', '鄰近 Mekong Plaza'),
  ('Located in Dobson Square', '位於 Dobson Square'),
  ('Near Dobson Square', '鄰近 Dobson Square'),
  ('Located in Chandler Ranch', '位於 Chandler Ranch'),
  ('Near Chandler Ranch', '鄰近 Chandler Ranch'),
  ('Located in Mesa Main Marketplace / H Mart', '位於 Mesa Main Marketplace / H Mart'),
  ('Near Mesa Main Marketplace / H Mart', '鄰近 Mesa Main Marketplace / H Mart'),
  ('Located in Three Fountains Plaza', '位於 Three Fountains Plaza'),
  ('Near Three Fountains Plaza', '鄰近 Three Fountains Plaza'),
  ('Located in Peoria Lee Lee center', '位於皮奧里亞 Lee Lee 購物中心'),
  ('Near Peoria Lee Lee center', '鄰近皮奧里亞 Lee Lee 購物中心'),
  ('Located in Lee Lee Plaza Tucson', '位於土桑 Lee Lee Plaza'),
  ('Near Lee Lee Plaza Tucson', '鄰近土桑 Lee Lee Plaza'),
  ('Located in Dobson Park Plaza Chandler', '位於錢德勒 Dobson Park Plaza'),
  ('Near Dobson Park Plaza Chandler', '鄰近錢德勒 Dobson Park Plaza');
create temporary table tag_drop (en text primary key) on commit drop;
insert into tag_drop (en) values
  ('Delivery Best Chinese food for Pickup'),
  ('chandler chinese food'),
  ('d & Y chinese'),
  ('d & Y chinese glendale'),
  ('d & Y chinese menu'),
  ('glendale chinese takeout'),
  ('glendale chinese food'),
  ('glendale chinese restaurants'),
  ('tsing tao chinese cuisine'),
  ('tsing tao'),
  ('tsing tao meza'),
  ('tsing tao menu'),
  ('meza chinese delivery'),
  ('meza chinese food'),
  ('AZ 85301 Chinese food for Pickup Order Chinese food for Pickup'),
  ('Best Chinese food for Pickup'),
  ('szechuan cuisine order online chinese'),
  ('AZ 85014 Chinese food for Pickup Delivery Order Chinese food for Pickup'),
  ('AZ 85016 Chinese food for Pickup Delivery Order Chinese food for Pickup'),
  ('BeiJing Chinese Food'),
  ('#13 Chandler Restaurant'),
  ('yes cafe'),
  ('yes cafe chandler'),
  ('yes cafe menu'),
  ('chandler chinese takeout'),
  ('chandler chinese restaurants'),
  ('red dragon chinese food restaurant'),
  ('red dragon chinese food'),
  ('red dragon chinese food chandler'),
  ('red dragon chinese food menu'),
  ('chandler chinese delivery');

update public.businesses b set
  services_json = coalesce((
    select jsonb_agg(
             case when t.zh is not null
                  then jsonb_build_object('en', e.elem_en, 'zh', t.zh)
                  else e.elem end
             order by e.o)
    from (select x.elem, x.o,
                 btrim(case when jsonb_typeof(x.elem) = 'string' then x.elem #>> '{}' else x.elem ->> 'en' end) as elem_en,
                 nullif(btrim(case when jsonb_typeof(x.elem) = 'string' then null else x.elem ->> 'zh' end), '') as elem_zh
          from jsonb_array_elements(b.services_json) with ordinality as x(elem, o)) e
    left join tag_zh t on t.en = e.elem_en and e.elem_zh is null
    where not (e.elem_zh is null and e.elem_en in (select en from tag_drop))
  ), '[]'::jsonb),
  last_updated = now()
where jsonb_typeof(b.services_json) = 'array'
  and exists (
    select 1 from jsonb_array_elements(b.services_json) x(elem)
    where nullif(btrim(case when jsonb_typeof(x.elem) = 'string' then null else x.elem ->> 'zh' end), '') is null
      and btrim(case when jsonb_typeof(x.elem) = 'string' then x.elem #>> '{}' else x.elem ->> 'en' end)
          in (select en from tag_zh union all select en from tag_drop));

commit;
