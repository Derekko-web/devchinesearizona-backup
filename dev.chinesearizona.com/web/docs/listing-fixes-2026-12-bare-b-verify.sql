-- Verify batch B after applying parts 1-4, chain-names and hide (issue #605). Read-only.
-- Expected result: one row: filled = 19, filled_match = 19, mismatched = '' (empty), hidden = 5.
-- A NULL expected md5 means the field is not changed by this batch and is not checked.
with expected(slug, name_zh, phone, hours, short_en, short_zh, desc_en, desc_zh, aliases) as (values
  ('hong-kong-gifts-mesa', NULL, NULL, NULL, 'be14918531d9029896c571e934878d8a', '08edac35007a8b44c6085efa9d2eed18', '1986b5f244ad06ce10da0d3226e6b39b', 'fb97e24d0d159fd21975fdcdd81dfdaf', '{}'::text[]),
  ('claw-zone-mesa', NULL, NULL, NULL, '59c58865d152c181c0bc050b21ea0cd3', '02f9bcbafd6a35d13e21f416299fdd0f', '36a01d2974e31381afd342900486efab', '8d445f6030e4a1a24acc87d538cc1c16', '{}'::text[]),
  ('cloud-studio-mesa', NULL, NULL, NULL, '5a7eb2967fc8ca712534b86be909d948', 'a34f7da160c2ee4608efa023fca9e518', 'b30544b8f782611f52eceda6b7e28a28', '442d864b19b8183aa8d2f265bd2151a5', '{}'::text[]),
  ('populus-beauty-mesa', NULL, NULL, NULL, 'cc28b8ee3c27743a1b989649d51ed3d5', 'cb58f663bce204ec0dcc983f229867db', 'ee62e08326f82c05dbfdf170aed4b6ce', '65b50242409d0c7d8ab52ae52a66152d', '{}'::text[]),
  ('thai-foot-massage-mesa', NULL, NULL, NULL, '06c71f6f6ab60adcb36a797c710e0505', '80f16b8a6f9f7b0d6d5c532857cdf829', '9ff92418e78f3467cbfb22e2d3be08a8', '38ba46bb2c053a872ed89efd25829f98', '{}'::text[]),
  ('heads-up-spa-mesa', NULL, NULL, NULL, 'd5ac64879fa4a2aff1bd9064eb1ace6c', '280f56223905e61c235aa9756df8e636', 'a740c6cd336b7440bf8a805569a780fd', '758793b9ea233bc330a9ee62e7e6ab43', '{}'::text[]),
  ('hung-s-hair-design-by-victor-mesa', NULL, NULL, NULL, 'd27932f66f5099e71ae54bce288c7269', 'e3a9076c60d667fe88a8c1d49ae39777', '94ec50fa9f7cfc25ec5ec2030001eb27', '96e401092cf1c8361d5a38f946a014bc', '{}'::text[]),
  ('global-courier-express-mesa', NULL, NULL, NULL, '467f691b6dc518a50a23b4dafdcdc513', '32e14a9f01984a74879ccf430fdf687d', 'd22e6a38cab9a1def7452b336cfe5193', 'f25626cd777c8a43bdeb037989916644', '{}'::text[]),
  ('phoenix-int-l-travel-and-tours-mesa', NULL, NULL, NULL, 'd406541a910ff32d2474ed3dfde243e9', '0cd012327be16d71dd5a3ffd02d648d3', '6efe3429076174f32d907a604d424d75', '35f05afc39ac55180d9de3c0fd5fef5a', '{}'::text[]),
  ('wong-insurance-agency-mesa', NULL, NULL, NULL, '2acecd8c24a1f550a7f89921bc993cea', 'c5b0e1d2d6e5521f05e8666c4e4fd00d', '399d08797a3138d3abc105b822823ac2', '2e6eb7b5528825e9424658a8103784eb', '{}'::text[]),
  ('fu-jing-funding-llc-mesa', NULL, NULL, NULL, 'a9df9a18884886783943cf24e7db2e4e', '5763db456f6dcf4cb21e494254d7c50d', 'd8db6fb752a1a7c7c2cc4306e600ae49', '1e25757ad7fbf08db2b65f6ea1850a76', '{}'::text[]),
  ('miniso-mesa', '8c7a742d283b843eb51fdc9b74b05aca', NULL, NULL, 'ad182867065567f6b532848847d8e701', 'ce7e52183b9002b8904adeec7d04fa3e', '44d89b7dd66ca616a839c97bdc3aa262', 'e3ee5f2c85e5658513c80404b07a28fd', array['名創優品','名创优品']::text[]),
  ('hodori-mesa', NULL, '54d235f0f41071f16ab4403d9f1b0f14', '53963e5e2214468ba9c3cd7edcbad617', 'cbd9350f0e3fb630cc022022ce5d6d48', '6ec31ba5988b39ad57eedd7099b4352f', '2059cb24912ce50347b00893697c2312', 'a729889bf4495c9e3284c4d3f111798d', '{}'::text[]),
  ('daruma-mesa', NULL, NULL, NULL, 'a1e21c2783df184ecd341dd4cbe4c64c', 'ac19da88e32a5f5b19d6264e3b8f4b8f', '3b76e33d6dc9563d6cede7792efafca8', '795196342a7fa92101e4274ca5bd60be', '{}'::text[]),
  ('tipsy-chicken-mesa', NULL, NULL, NULL, '0e604f267a2dc656a512a73441f111ff', 'bd7fd85bb05d86cd9b0f1bbdf3d0986e', 'aede600633dcd9900904e1eed74a3b7e', '932cb533a56a0518a000ac98e40b6d94', '{}'::text[]),
  ('haidilao-mesa', '7d68b40981809014b645b1d420c7e37c', NULL, NULL, '89d49029ca485253731b93d7209ea0c3', 'a8665720091c5c42bf4d7e351f7b942f', '167b4890aec9ea0f8dedee25672762f0', 'c6680528a048056d9a65261500e7daf8', array['海底撈','海底捞']::text[]),
  ('meet-fresh-mesa', '396ae89213f6a6fc4ee4c2e491bb3c87', NULL, NULL, '9670cdeece1402ca9253b55412b55e7c', '52c95e39630924f63d0cf39441514cd2', '025685842f3829a0ddee088ffd220427', 'aad652748dd242fb2fbeb6365535964e', array['鮮芋仙','鲜芋仙']::text[]),
  ('meet-fresh-chandler', '396ae89213f6a6fc4ee4c2e491bb3c87', NULL, NULL, 'd49fad3727ff72b6a03a559314f0f63a', '23c6b1e1979810ce4ef7c7956f9c99cb', '16a91e67a17f3c80c1261f2659cd1ad8', '49bbc79cb35dd32ccdd92ddd6cca207d', array['鮮芋仙','鲜芋仙']::text[]),
  ('85-degrees-chandler', '4a5803a2f2443cf797b4a4ffeaac880c', NULL, NULL, '2d1f7c6b2e1a2055ab4cb90e7c11c359', '681ee0b675a8f912ed24219e1e16609a', '0430222bec80096b5c41d2c8b6b5a7ed', 'eb74fafb05d2bf38e78cb3450fe60eb6', array['85度C','85度c']::text[])
), checked as (
  select e.slug,
    (e.name_zh is null or md5(b.name_zh_tw) = e.name_zh)
    and (e.phone is null or md5(b.phone) = e.phone)
    and (e.hours is null or md5(b.hours_json::text) = e.hours)
    and md5(b.short_description_en) = e.short_en and md5(b.short_description_zh_tw) = e.short_zh
    and md5(b.description_en) = e.desc_en and md5(b.description_zh_tw) = e.desc_zh
    and coalesce(b.search_aliases, '{}') @> e.aliases as ok
  from expected e join public.businesses b on b.slug = e.slug
)
select count(*) as filled, count(*) filter (where ok) as filled_match,
       coalesce(string_agg(slug, ', ') filter (where not ok), '') as mismatched,
       (select count(*) from public.businesses where status = 'suppressed' and slug in ('hong-kong-cafe-mesa', 'udon-shin-mesa', 'korea-mart-mesa', 'hungs-hair-design-mesa', 'nagasaki-grill-toh-zan-mesa')) as hidden
from checked;
