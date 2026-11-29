-- Restore for listing-fixes-2026-11-photos.sql (issue #551).
-- One block per listing: id, slug, status, and every URL the removal took out, then an update that puts
-- back the exact hero_image and gallery read from production on 2026-11-29. Each update only runs if the
-- row still looks as the removal left it, so it never overwrites a photo an owner added since.
-- 145 listings, 364 URLs. One transaction.

begin;

-- b5b0cb43-23e9-49aa-aded-00fcbd14f983  85-degrees-chandler  (live)
--   removed: https://cdn6.localdatacdn.com/images/7451755/d_85c_bakery_cafe_chandler_photo.jpg?q=69b3e7d0c322d
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/7451755/d_85c_bakery_cafe_chandler_photo.jpg?q=69b3e7d0c322d', gallery = '{}'::text[], last_updated = now()
where id = 'b5b0cb43-23e9-49aa-aded-00fcbd14f983' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- ba6fd7cd-ad3f-40ba-8fac-bf04d5946f04  99-ranch-market-chandler  (live)
--   removed: https://www.azcentral.com/gcdn/-mm-/a5076e7a43a0cec6129489319d0fb728e2cd1814/c=0-264-5184-3193/local/-/media/2017/04/07/NJGroup/Bridgewater/636271627202751637-99-Ranch-4.jpg?width=3200&height=1809&fit=crop&format=pjpg&auto=webp
--   removed: https://www.azcentral.com/gcdn/-mm-/a5076e7a43a0cec6129489319d0fb728e2cd1814/c=0-264-5184-3193/local/-/media/2017/04/07/NJGroup/Bridgewater/636271627202751637-99-Ranch-4.jpg?width=1600&height=800&fit=crop&format=pjpg&auto=webp
--   removed: https://www.azcentral.com/gcdn/presto/2021/06/04/PPHX/24b24667-5e2b-453e-a2dc-a1cf4881eed6-SC0577.JPG?crop=3124,1758,x0,y0&width=3124&height=1758&format=pjpg&auto=webp
--   removed: https://www.azcentral.com/gcdn/presto/2021/06/04/PPHX/24b24667-5e2b-453e-a2dc-a1cf4881eed6-SC0577.JPG?crop=3124,1758,x0,y0&width=1600&height=800&format=pjpg&auto=webp
--   removed: https://www.azcentral.com/gcdn/-mm-/a5076e7a43a0cec6129489319d0fb728e2cd1814/c=0-264-5184-3193/local/-/media/2017/04/07/NJGroup/Bridgewater/636271627202751637-99-Ranch-4.jpg?width=660&height=373&fit=crop&format=pjpg&auto=webp
--   removed: https://www.azcentral.com/gcdn/presto/2021/06/04/PPHX/24b24667-5e2b-453e-a2dc-a1cf4881eed6-SC0577.JPG?width=660&height=461&fit=crop&format=pjpg&auto=webp
--   removed: https://www.azcentral.com/gcdn/presto/2021/06/04/PPHX/f7990fa0-c6a9-4258-884c-576521535c66-_DSC0813.JPG?width=660&height=485&fit=crop&format=pjpg&auto=webp
update public.businesses set hero_image = 'https://www.azcentral.com/gcdn/-mm-/a5076e7a43a0cec6129489319d0fb728e2cd1814/c=0-264-5184-3193/local/-/media/2017/04/07/NJGroup/Bridgewater/636271627202751637-99-Ranch-4.jpg?width=3200&height=1809&fit=crop&format=pjpg&auto=webp', gallery = array['https://www.azcentral.com/gcdn/-mm-/a5076e7a43a0cec6129489319d0fb728e2cd1814/c=0-264-5184-3193/local/-/media/2017/04/07/NJGroup/Bridgewater/636271627202751637-99-Ranch-4.jpg?width=1600&height=800&fit=crop&format=pjpg&auto=webp','https://www.azcentral.com/gcdn/presto/2021/06/04/PPHX/24b24667-5e2b-453e-a2dc-a1cf4881eed6-SC0577.JPG?crop=3124,1758,x0,y0&width=3124&height=1758&format=pjpg&auto=webp','https://www.azcentral.com/gcdn/presto/2021/06/04/PPHX/24b24667-5e2b-453e-a2dc-a1cf4881eed6-SC0577.JPG?crop=3124,1758,x0,y0&width=1600&height=800&format=pjpg&auto=webp','https://www.azcentral.com/gcdn/-mm-/a5076e7a43a0cec6129489319d0fb728e2cd1814/c=0-264-5184-3193/local/-/media/2017/04/07/NJGroup/Bridgewater/636271627202751637-99-Ranch-4.jpg?width=660&height=373&fit=crop&format=pjpg&auto=webp','https://www.azcentral.com/gcdn/presto/2021/06/04/PPHX/24b24667-5e2b-453e-a2dc-a1cf4881eed6-SC0577.JPG?width=660&height=461&fit=crop&format=pjpg&auto=webp','https://www.azcentral.com/gcdn/presto/2021/06/04/PPHX/f7990fa0-c6a9-4258-884c-576521535c66-_DSC0813.JPG?width=660&height=485&fit=crop&format=pjpg&auto=webp']::text[], last_updated = now()
where id = 'ba6fd7cd-ad3f-40ba-8fac-bf04d5946f04' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 1276b1f2-b72a-46a0-b428-197d3d4f4448  a-ma-s-kitchen-and-pho-chandler  (live)
--   removed: https://cdn6.localdatacdn.com/images/9059194/d_a_ma_s_kitchen_pho_photo.jpg?q=69b67ce398f27
--   removed: https://cdn6.localdatacdn.com/images/9059194/m_a_ma_s_kitchen_pho_photo.jpg?q=69b67ce398f2e
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/9059194/d_a_ma_s_kitchen_pho_photo.jpg?q=69b67ce398f27', gallery = array['https://cdn6.localdatacdn.com/images/9059194/m_a_ma_s_kitchen_pho_photo.jpg?q=69b67ce398f2e']::text[], last_updated = now()
where id = '1276b1f2-b72a-46a0-b428-197d3d4f4448' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 315cb193-d895-402c-adcd-77f05a227616  aa-ozzy-bakery-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/3826292/d_aa_ozzy_bakery_photo.jpg?q=69d40c63efc5d
--   removed: https://cdn6.localdatacdn.com/images/3826292/m_aa_ozzy_bakery_photo.jpg?q=69d40c63efc57
--   removed: https://cdn6.localdatacdn.com/images/3826292/d_aa_ozzy_bakery_menu.jpg?q=69d40c63efc61
--   removed: https://cdn6.localdatacdn.com/images/3826292/m_aa_ozzy_bakery_menu.jpg?q=69d40c63efc64
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3826292/d_aa_ozzy_bakery_photo.jpg?q=69d40c63efc5d', gallery = array['https://cdn6.localdatacdn.com/images/3826292/m_aa_ozzy_bakery_photo.jpg?q=69d40c63efc57','https://cdn6.localdatacdn.com/images/3826292/d_aa_ozzy_bakery_menu.jpg?q=69d40c63efc61','https://cdn6.localdatacdn.com/images/3826292/m_aa_ozzy_bakery_menu.jpg?q=69d40c63efc64']::text[], last_updated = now()
where id = '315cb193-d895-402c-adcd-77f05a227616' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- b1ee0c44-c5e1-4cee-ac9f-c731d26b654b  ace-hardware-peoria  (suppressed)
--   removed: https://cdn10.localdatacdn.com/az/peoria/2902683/original/wUHYsvFNmk.jpeg
update public.businesses set hero_image = 'https://cdn10.localdatacdn.com/az/peoria/2902683/original/wUHYsvFNmk.jpeg', gallery = '{}'::text[], last_updated = now()
where id = 'b1ee0c44-c5e1-4cee-ac9f-c731d26b654b' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 21d77dd0-a266-4459-8540-6b2b5f09fa5c  an-lac-mesa  (live)
--   removed: https://cdn9.localdatacdn.com/az/mesa/8187295/original/jUbmOJ2SBw.jpg
update public.businesses set hero_image = 'https://cdn9.localdatacdn.com/az/mesa/8187295/original/jUbmOJ2SBw.jpg', gallery = '{}'::text[], last_updated = now()
where id = '21d77dd0-a266-4459-8540-6b2b5f09fa5c' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 63e5d1dd-7caa-4beb-b837-55bd38085f66  arizona-central-credit-union-chandler  (suppressed)
--   removed: https://cdn9.localdatacdn.com/az/chandler/2541454/original/CIeRpHKMsA.jpg
update public.businesses set hero_image = 'https://cdn9.localdatacdn.com/az/chandler/2541454/original/CIeRpHKMsA.jpg', gallery = '{}'::text[], last_updated = now()
where id = '63e5d1dd-7caa-4beb-b837-55bd38085f66' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- e21787b2-d655-40d1-af5f-8eda4a87bf16  artistic-dragon-jeweler-mesa  (live)
--   removed: https://cdn10.localdatacdn.com/az/mesa/5047442/original/cz3MJPZSFi.jpeg
update public.businesses set hero_image = 'https://cdn10.localdatacdn.com/az/mesa/5047442/original/cz3MJPZSFi.jpeg', gallery = '{}'::text[], last_updated = now()
where id = 'e21787b2-d655-40d1-af5f-8eda4a87bf16' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 1e719ac5-2701-4195-bb27-d494515cef9f  asian-cafe-express-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/3369447/d_asian_cafe_express_photo.jpg?q=69cf379cc72f4
--   removed: https://cdn6.localdatacdn.com/images/3369447/m_asian_cafe_express_photo.jpg?q=69cf379cc72f0
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3369447/d_asian_cafe_express_photo.jpg?q=69cf379cc72f4', gallery = array['https://cdn6.localdatacdn.com/images/3369447/m_asian_cafe_express_photo.jpg?q=69cf379cc72f0']::text[], last_updated = now()
where id = '1e719ac5-2701-4195-bb27-d494515cef9f' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 7921ca03-1929-419e-bb1b-74d2f913f250  asian-garden-express-glendale  (live)
--   removed: https://cdn6.localdatacdn.com/images/3367452/d_asian_garden_express_photo.jpg?q=6862305e0cab1
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3367452/d_asian_garden_express_photo.jpg?q=6862305e0cab1', gallery = '{}'::text[], last_updated = now()
where id = '7921ca03-1929-419e-bb1b-74d2f913f250' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- cb05052e-2dd0-4671-ad18-52952d6adb88  ba-dar-tucson  (live)
--   removed: https://cdn6.localdatacdn.com/images/3365487/d_ba_dar_chinese_restaurant_photo.jpg?q=69cf2a79ba28f
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3365487/d_ba_dar_chinese_restaurant_photo.jpg?q=69cf2a79ba28f', gallery = array['https://lh3.googleusercontent.com/sitesv/AA5AbUBaKlRxq97ZXE0G5n4FUGSgrpAxDF0cxeWGLPV46Po4rNryM0hjkuYMX2oCwl2I8cJKG4ceER1BSrfR24T8fmaNbp9MQxWJ_yNP96K9a58I5Wbkan78KCl21RTrRh8nq4rs8QeoyHlAtbxcyXN09E3xkTy42Ik7Vcgujdq01raC9UJvAqp1VeA4MYSrzkLM5aMagbSNsQA9kihgRWFP_s-r1snt11LT5vyK270=w1280','https://lh3.googleusercontent.com/sitesv/AA5AbUD8jgtQHSQ8T2D7Lr2i1sZn9Vh1CWB_wIZFKbvIj2B0MzXHj0MXD1XCXBW_-uKTeHrpkD-At7tcnpTD2xhgP1OREVHlgQaV2VF0YR_1gMqizrF4Qky5lN3FmmRqeFs6QYiG0IIYdrUhCeiSZmsI6c_uZ_sTYi_40kPeomCd6nnrRrGCjh7jU-lSuI7eaqMExKgYyRGGycUZrJqy2hVYSepgIhUD8JoFvu0a=w1280','https://lh3.googleusercontent.com/sitesv/AA5AbUDm-4u8iv6L5QnlOafKyD9Q56Ik8CgFpsAMVPYKZTaxYeTU9TyKOETFo16Oekzvp6MT2Rc2Rgf5IRgRb7VxwHeD11Wz3XDbJ_FJJHx67DcVb6YGBVtMXLAv-PdcTEuNgk3-lDRROgzftDpeo1cZYt2X98wcg7IBl5F-BcJjIkOToE5CQQq39tjU=w1280']::text[], last_updated = now()
where id = 'cb05052e-2dd0-4671-ad18-52952d6adb88' and hero_image is not distinct from NULL and gallery = array['https://lh3.googleusercontent.com/sitesv/AA5AbUBaKlRxq97ZXE0G5n4FUGSgrpAxDF0cxeWGLPV46Po4rNryM0hjkuYMX2oCwl2I8cJKG4ceER1BSrfR24T8fmaNbp9MQxWJ_yNP96K9a58I5Wbkan78KCl21RTrRh8nq4rs8QeoyHlAtbxcyXN09E3xkTy42Ik7Vcgujdq01raC9UJvAqp1VeA4MYSrzkLM5aMagbSNsQA9kihgRWFP_s-r1snt11LT5vyK270=w1280','https://lh3.googleusercontent.com/sitesv/AA5AbUD8jgtQHSQ8T2D7Lr2i1sZn9Vh1CWB_wIZFKbvIj2B0MzXHj0MXD1XCXBW_-uKTeHrpkD-At7tcnpTD2xhgP1OREVHlgQaV2VF0YR_1gMqizrF4Qky5lN3FmmRqeFs6QYiG0IIYdrUhCeiSZmsI6c_uZ_sTYi_40kPeomCd6nnrRrGCjh7jU-lSuI7eaqMExKgYyRGGycUZrJqy2hVYSepgIhUD8JoFvu0a=w1280','https://lh3.googleusercontent.com/sitesv/AA5AbUDm-4u8iv6L5QnlOafKyD9Q56Ik8CgFpsAMVPYKZTaxYeTU9TyKOETFo16Oekzvp6MT2Rc2Rgf5IRgRb7VxwHeD11Wz3XDbJ_FJJHx67DcVb6YGBVtMXLAv-PdcTEuNgk3-lDRROgzftDpeo1cZYt2X98wcg7IBl5F-BcJjIkOToE5CQQq39tjU=w1280']::text[];

-- 1f0c292e-4d46-475c-ab7a-0a7e061c1570  bbq-chicken-chandler  (live)
--   removed: https://cdn6.localdatacdn.com/images/7283645/d_bb_q_chicken_chandler_photo.jpg?q=69b366920de90
--   removed: https://cdn6.localdatacdn.com/images/7283645/m_bb_q_chicken_chandler_photo.jpg?q=69b366920de87
--   removed: https://cdn6.localdatacdn.com/images/7283645/m_bb_q_chicken_chandler_menu.jpg?q=69b366920de8c
--   removed: https://cdn6.localdatacdn.com/images/7283645/d_bb_q_chicken_chandler_menu.jpg?q=69b366920de93
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/7283645/d_bb_q_chicken_chandler_photo.jpg?q=69b366920de90', gallery = array['https://cdn6.localdatacdn.com/images/7283645/m_bb_q_chicken_chandler_photo.jpg?q=69b366920de87','https://cdn6.localdatacdn.com/images/7283645/m_bb_q_chicken_chandler_menu.jpg?q=69b366920de8c','https://cdn6.localdatacdn.com/images/7283645/d_bb_q_chicken_chandler_menu.jpg?q=69b366920de93']::text[], last_updated = now()
where id = '1f0c292e-4d46-475c-ab7a-0a7e061c1570' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- ba557c68-5df1-4ec5-b4eb-d9da56aefeaf  beijing-acupuncture-and-health-center-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/6246620/m_beijing_acupuncture_photo.jpg?q=69a499903ba8d
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/6246620/m_beijing_acupuncture_photo.jpg?q=69a499903ba8d', gallery = '{}'::text[], last_updated = now()
where id = 'ba557c68-5df1-4ec5-b4eb-d9da56aefeaf' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 68c9d3ce-fd43-4783-8f0e-1221c78d2bbb  beijing-chinese-food-chandler  (live)
--   removed: https://cdn6.localdatacdn.com/images/3365956/d_beijing_restaurant_photo.jpg?q=69cf2c0b74b1c
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3365956/d_beijing_restaurant_photo.jpg?q=69cf2c0b74b1c', gallery = array['http://beijingchandleraz.com/images2/dm02.jpg','http://beijingchandleraz.com/images2/dm03.jpg','http://beijingchandleraz.com/images2/dm04.jpg','http://beijingchandleraz.com/images2/dm05.jpg','http://beijingchandleraz.com/images2/dm06.jpg','http://beijingchandleraz.com/images2/dm07.jpg']::text[], last_updated = now()
where id = '68c9d3ce-fd43-4783-8f0e-1221c78d2bbb' and hero_image is not distinct from NULL and gallery = array['http://beijingchandleraz.com/images2/dm02.jpg','http://beijingchandleraz.com/images2/dm03.jpg','http://beijingchandleraz.com/images2/dm04.jpg','http://beijingchandleraz.com/images2/dm05.jpg','http://beijingchandleraz.com/images2/dm06.jpg','http://beijingchandleraz.com/images2/dm07.jpg']::text[];

-- 4b308cae-272c-4afc-9a4c-b2a336bdeadc  beijing-express-tempe  (live)
--   removed: https://cdn6.localdatacdn.com/images/3369504/d_beijing_express_photo.jpg?q=69cf37c703863
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3369504/d_beijing_express_photo.jpg?q=69cf37c703863', gallery = '{}'::text[], last_updated = now()
where id = '4b308cae-272c-4afc-9a4c-b2a336bdeadc' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 9ae6a846-cdff-453c-918b-1881fa51942b  big-bowl-restaurant-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/3369536/d_big_bowl_chinese_restaurant_photo.jpg?q=69d382800b1a8
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3369536/d_big_bowl_chinese_restaurant_photo.jpg?q=69d382800b1a8', gallery = array['http://sitecdn.restaurant888.com/images/VISA.gif','http://sitecdn.restaurant888.com/images/MASTER.gif','http://sitecdn.restaurant888.com/images/AMERICAN EXPRESS.gif','http://sitecdn.restaurant888.com/images/DISCOVER.gif','http://sitecdn.restaurant888.com/images/CASH.gif','https://img.us980.com/p?r=512551131&s=w0f7P%2BhZg8q1gA0%2BbkuN199OflevV4ooLpvSmfnEu5X%2F2GkWoiSs5nwx1GvHCDeDDIy5ToobiY1WNq5JHFORvQ%3D%3D&w=250&h=187']::text[], last_updated = now()
where id = '9ae6a846-cdff-453c-918b-1881fa51942b' and hero_image is not distinct from NULL and gallery = array['http://sitecdn.restaurant888.com/images/VISA.gif','http://sitecdn.restaurant888.com/images/MASTER.gif','http://sitecdn.restaurant888.com/images/AMERICAN EXPRESS.gif','http://sitecdn.restaurant888.com/images/DISCOVER.gif','http://sitecdn.restaurant888.com/images/CASH.gif','https://img.us980.com/p?r=512551131&s=w0f7P%2BhZg8q1gA0%2BbkuN199OflevV4ooLpvSmfnEu5X%2F2GkWoiSs5nwx1GvHCDeDDIy5ToobiY1WNq5JHFORvQ%3D%3D&w=250&h=187']::text[];

-- a678bd08-d67c-4a2c-bfa9-addf87fdafe0  big-wa-chinese-tempe  (live)
--   removed: https://cdn6.localdatacdn.com/images/3365964/d_big_wa_chinese_photo.jpg?q=69cf2c1228fd6
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3365964/d_big_wa_chinese_photo.jpg?q=69cf2c1228fd6', gallery = array['https://www.bigwatempe.com/Uploads/ueditor/image/20210716/6376202988680248071956315.png','https://www.bigwatempe.com/dist/image/index/in-cpjt.png','https://www.bigwatempe.com/Uploads/ueditor/image/20220304/6378198300437448866848055.png','https://www.bigwatempe.com/Uploads/ueditor/image/20220304/6378198333316887414259737.png','https://www.bigwatempe.com/Uploads/ueditor/image/20220304/6378198304117291468304803.png','https://www.bigwatempe.com/Uploads/ueditor/image/20210628/6376047602773246303444900.png']::text[], last_updated = now()
where id = 'a678bd08-d67c-4a2c-bfa9-addf87fdafe0' and hero_image is not distinct from NULL and gallery = array['https://www.bigwatempe.com/Uploads/ueditor/image/20210716/6376202988680248071956315.png','https://www.bigwatempe.com/dist/image/index/in-cpjt.png','https://www.bigwatempe.com/Uploads/ueditor/image/20220304/6378198300437448866848055.png','https://www.bigwatempe.com/Uploads/ueditor/image/20220304/6378198333316887414259737.png','https://www.bigwatempe.com/Uploads/ueditor/image/20220304/6378198304117291468304803.png','https://www.bigwatempe.com/Uploads/ueditor/image/20210628/6376047602773246303444900.png']::text[];

-- 7ba6886f-2647-4819-8456-4976d70b703b  binh-duong-quan-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/5931464/d_binh_duong_quan_photo.jpg?q=677f23120717a
--   removed: https://cdn6.localdatacdn.com/images/5931464/m_binh_duong_quan_photo.jpg?q=677f231207168
--   removed: https://cdn6.localdatacdn.com/images/5931464/m_binh_duong_quan_menu.jpg?q=677f231207184
--   removed: https://cdn6.localdatacdn.com/images/5931464/d_binh_duong_quan_menu.jpg?q=677f23120718f
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/5931464/d_binh_duong_quan_photo.jpg?q=677f23120717a', gallery = array['https://cdn6.localdatacdn.com/images/5931464/m_binh_duong_quan_photo.jpg?q=677f231207168','https://cdn6.localdatacdn.com/images/5931464/m_binh_duong_quan_menu.jpg?q=677f231207184','https://cdn6.localdatacdn.com/images/5931464/d_binh_duong_quan_menu.jpg?q=677f23120718f']::text[], last_updated = now()
where id = '7ba6886f-2647-4819-8456-4976d70b703b' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- bfbbe476-8fbe-4f94-af1f-51b4d1e20bff  bomboba-peoria  (live)
--   removed: https://cdn6.localdatacdn.com/images/3831134/d_bomboba_photo.jpg?q=69a8e028c4cf9
--   removed: https://cdn6.localdatacdn.com/images/3831134/m_bomboba_photo.jpg?q=69a8e028c4cf2
--   removed: https://cdn6.localdatacdn.com/images/3831134/d_bomboba_menu.jpg?q=69a8e028c4cfe
--   removed: https://cdn6.localdatacdn.com/images/3831134/m_bomboba_menu.jpg?q=69a8e028c4d05
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3831134/d_bomboba_photo.jpg?q=69a8e028c4cf9', gallery = array['https://cdn6.localdatacdn.com/images/3831134/m_bomboba_photo.jpg?q=69a8e028c4cf2','https://cdn6.localdatacdn.com/images/3831134/d_bomboba_menu.jpg?q=69a8e028c4cfe','https://cdn6.localdatacdn.com/images/3831134/m_bomboba_menu.jpg?q=69a8e028c4d05']::text[], last_updated = now()
where id = 'bfbbe476-8fbe-4f94-af1f-51b4d1e20bff' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- fe38a3da-d3e8-4f1c-b8ce-46965ae66a6b  bun-bo-hue-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/4901555/d_bun_bo_hue_photo.jpg?q=69d4dbc1bfd64
--   removed: https://cdn6.localdatacdn.com/images/4901555/m_bun_bo_hue_photo.jpg?q=69d4dbc1bfd5b
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/4901555/d_bun_bo_hue_photo.jpg?q=69d4dbc1bfd64', gallery = array['https://cdn6.localdatacdn.com/images/4901555/m_bun_bo_hue_photo.jpg?q=69d4dbc1bfd5b']::text[], last_updated = now()
where id = 'fe38a3da-d3e8-4f1c-b8ce-46965ae66a6b' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 75ff4a73-49b6-427d-8a7c-4b992ccf1fbf  carl-s-jr-peoria  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/18255/d_carl_s_jr_photo.jpg?q=69cbc1c840ac5
--   removed: https://cdn6.localdatacdn.com/images/18255/m_carl_s_jr_photo.jpg?q=69cbc1c840ac1
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/18255/d_carl_s_jr_photo.jpg?q=69cbc1c840ac5', gallery = array['https://cdn6.localdatacdn.com/images/18255/m_carl_s_jr_photo.jpg?q=69cbc1c840ac1']::text[], last_updated = now()
where id = '75ff4a73-49b6-427d-8a7c-4b992ccf1fbf' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- b8dd8113-cfde-4e7a-96d8-b82207a53911  cha-tea-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/5634504/d_cha_tea_photo.jpg?q=69d7b4e97268d
--   removed: https://cdn6.localdatacdn.com/images/5634504/m_cha_tea_photo.jpg?q=69d7b4e972697
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/5634504/d_cha_tea_photo.jpg?q=69d7b4e97268d', gallery = array['https://cdn6.localdatacdn.com/images/5634504/m_cha_tea_photo.jpg?q=69d7b4e972697']::text[], last_updated = now()
where id = 'b8dd8113-cfde-4e7a-96d8-b82207a53911' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 16064ee1-2cfa-4711-a05e-45a259753b78  chang-s-chinese-buffet-glendale  (live)
--   removed: https://cdn6.localdatacdn.com/images/3367442/d_chang_s_chinese_buffet_photo.jpg?q=6862301be7563
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3367442/d_chang_s_chinese_buffet_photo.jpg?q=6862301be7563', gallery = '{}'::text[], last_updated = now()
where id = '16064ee1-2cfa-4711-a05e-45a259753b78' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 78f23a03-e84f-465e-af44-29523fed555e  china-jade-tempe  (live)
--   removed: https://cdn6.localdatacdn.com/images/3366037/d_china_jade_photo.jpg?q=69cf2c523323a
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3366037/d_china_jade_photo.jpg?q=69cf2c523323a', gallery = '{}'::text[], last_updated = now()
where id = '78f23a03-e84f-465e-af44-29523fed555e' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 92fcbf8d-bba0-422b-9b3a-264e512cbf80  china-magic-noodle-house-chandler  (stale)
--   removed: https://cdn2.usarestaurants.info/assets/uploads/80c26eb96c1b4f3b99490d54970d0576_-united-states-arizona-maricopa-county-chandler-722434-china-magic-noodle-househtm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/47292d8645aa16a5884fcf6eab3231fb_-united-states-arizona-maricopa-county-chandler-722434-china-magic-noodle-househtm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/9d791c86401b065e280a1a1e00f21e4f_-united-states-arizona-maricopa-county-chandler-722434-china-magic-noodle-househtm.jpg
update public.businesses set hero_image = 'https://cdn2.usarestaurants.info/assets/uploads/80c26eb96c1b4f3b99490d54970d0576_-united-states-arizona-maricopa-county-chandler-722434-china-magic-noodle-househtm.jpg', gallery = array['https://cdn2.usarestaurants.info/assets/uploads/47292d8645aa16a5884fcf6eab3231fb_-united-states-arizona-maricopa-county-chandler-722434-china-magic-noodle-househtm.jpg','https://cdn2.usarestaurants.info/assets/uploads/9d791c86401b065e280a1a1e00f21e4f_-united-states-arizona-maricopa-county-chandler-722434-china-magic-noodle-househtm.jpg']::text[], last_updated = now()
where id = '92fcbf8d-bba0-422b-9b3a-264e512cbf80' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 5359cb2a-e9e7-4ad7-bcfa-7778c7230a24  chinese-combo-thai-tucson  (live)
--   removed: https://cdn6.localdatacdn.com/images/3365443/d_chinese_combo_thai_cuisine_photo.jpg?q=69c12fb620f7c
--   removed: https://cdn6.localdatacdn.com/images/3365443/m_chinese_combo_thai_cuisine_photo.jpg?q=69c12fb620f77
--   removed: https://cdn6.localdatacdn.com/images/3365443/m_chinese_combo_thai_cuisine_menu.jpg?q=69c12fb620f80
--   removed: https://cdn6.localdatacdn.com/images/3365443/d_chinese_combo_thai_cuisine_menu.jpg?q=69c12fb620f84
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3365443/d_chinese_combo_thai_cuisine_photo.jpg?q=69c12fb620f7c', gallery = array['https://cdn6.localdatacdn.com/images/3365443/m_chinese_combo_thai_cuisine_photo.jpg?q=69c12fb620f77','https://cdn6.localdatacdn.com/images/3365443/m_chinese_combo_thai_cuisine_menu.jpg?q=69c12fb620f80','https://cdn6.localdatacdn.com/images/3365443/d_chinese_combo_thai_cuisine_menu.jpg?q=69c12fb620f84']::text[], last_updated = now()
where id = '5359cb2a-e9e7-4ad7-bcfa-7778c7230a24' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 0916cb7a-a0c8-4097-88d1-9094f56120c7  circle-k-chandler  (suppressed)
--   removed: https://cdn2.usarestaurants.info/assets/tumbnails/5b7316d5fafcb60a5fdceb0c411db717_-united-states-arizona-maricopa-county-chandler-circle-k-480-892-0597htm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/5b7316d5fafcb60a5fdceb0c411db717_-united-states-arizona-maricopa-county-chandler-circle-k-480-892-0597htm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/945d1cfe422dd46d5582a947966dacb2_-united-states-arizona-maricopa-county-chandler-circle-k-480-892-0597htm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/50fd0d6bce3dd5c68cad23a09e0251fb_-united-states-arizona-maricopa-county-chandler-circle-k-480-892-0597htm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/c6f07ff72a8d7554da30259cc1169f83_-united-states-arizona-maricopa-county-chandler-circle-k-480-892-0597htm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/30227c61bc436f94d2132fc1a47c6597_-united-states-arizona-maricopa-county-chandler-circle-k-480-892-0597htm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/f40ef91e4b53f946715d9cfbfdfbae65_-united-states-arizona-maricopa-county-chandler-circle-k-480-892-0597htm.jpg
update public.businesses set hero_image = 'https://cdn2.usarestaurants.info/assets/tumbnails/5b7316d5fafcb60a5fdceb0c411db717_-united-states-arizona-maricopa-county-chandler-circle-k-480-892-0597htm.jpg', gallery = array['https://cdn2.usarestaurants.info/assets/uploads/5b7316d5fafcb60a5fdceb0c411db717_-united-states-arizona-maricopa-county-chandler-circle-k-480-892-0597htm.jpg','https://cdn2.usarestaurants.info/assets/uploads/945d1cfe422dd46d5582a947966dacb2_-united-states-arizona-maricopa-county-chandler-circle-k-480-892-0597htm.jpg','https://cdn2.usarestaurants.info/assets/uploads/50fd0d6bce3dd5c68cad23a09e0251fb_-united-states-arizona-maricopa-county-chandler-circle-k-480-892-0597htm.jpg','https://cdn2.usarestaurants.info/assets/uploads/c6f07ff72a8d7554da30259cc1169f83_-united-states-arizona-maricopa-county-chandler-circle-k-480-892-0597htm.jpg','https://cdn2.usarestaurants.info/assets/uploads/30227c61bc436f94d2132fc1a47c6597_-united-states-arizona-maricopa-county-chandler-circle-k-480-892-0597htm.jpg','https://cdn2.usarestaurants.info/assets/uploads/f40ef91e4b53f946715d9cfbfdfbae65_-united-states-arizona-maricopa-county-chandler-circle-k-480-892-0597htm.jpg']::text[], last_updated = now()
where id = '0916cb7a-a0c8-4097-88d1-9094f56120c7' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 412f76f3-d001-4bab-af2b-1ecf3dcb8473  circle-k-tucson  (suppressed)
--   removed: https://cdn10.localdatacdn.com/az/tucson/1617929/original/a2akRZ1oJ3.jpg
update public.businesses set hero_image = 'https://cdn10.localdatacdn.com/az/tucson/1617929/original/a2akRZ1oJ3.jpg', gallery = '{}'::text[], last_updated = now()
where id = '412f76f3-d001-4bab-af2b-1ecf3dcb8473' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- ea2ae2ec-a8a3-4416-9568-919553cfd841  coconut-jelly-king-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/8598038/d_coconut_jelly_king_mesa_arizona_photo.jpg?q=69b6186ab80a3
--   removed: https://cdn6.localdatacdn.com/images/8598038/m_coconut_jelly_king_mesa_arizona_photo.jpg?q=69b6186ab809d
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/8598038/d_coconut_jelly_king_mesa_arizona_photo.jpg?q=69b6186ab80a3', gallery = array['https://cdn6.localdatacdn.com/images/8598038/m_coconut_jelly_king_mesa_arizona_photo.jpg?q=69b6186ab809d']::text[], last_updated = now()
where id = 'ea2ae2ec-a8a3-4416-9568-919553cfd841' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- e4e9cbf4-a551-4e89-94e2-7f91ea8d1fe9  com-tam-thuan-kieu-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/6012356/d_com_tam_thuan_kieu_photo.jpg?q=69d8d71da0fcc
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/6012356/d_com_tam_thuan_kieu_photo.jpg?q=69d8d71da0fcc', gallery = '{}'::text[], last_updated = now()
where id = 'e4e9cbf4-a551-4e89-94e2-7f91ea8d1fe9' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- bb94344a-2eb1-4758-ab7c-2e618ff15ecd  cvs-pharmacy-chandler  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/15353/preview.jpg
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/15353/preview.jpg', gallery = '{}'::text[], last_updated = now()
where id = 'bb94344a-2eb1-4758-ab7c-2e618ff15ecd' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 098f8278-e706-46a8-bfdd-623aa4b38bcc  cvs-pharmacy-mesa  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/2473612/preview.jpg
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/2473612/preview.jpg', gallery = '{}'::text[], last_updated = now()
where id = '098f8278-e706-46a8-bfdd-623aa4b38bcc' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 81967c34-3f24-42f9-813f-d0b45404c37b  cyclo-vietnamese-cuisine-chandler  (live)
--   removed: https://cdn6.localdatacdn.com/images/4925784/d_cyclo_vietnamese_cuisine_photo.jpg?q=69d53e2c80726
--   removed: https://cdn6.localdatacdn.com/images/4925784/m_cyclo_vietnamese_cuisine_photo.jpg?q=69d53e2c8071d
--   removed: https://cdn6.localdatacdn.com/images/4925784/m_cyclo_vietnamese_cuisine_menu.jpg?q=69d53e2c80722
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/4925784/d_cyclo_vietnamese_cuisine_photo.jpg?q=69d53e2c80726', gallery = array['https://cdn6.localdatacdn.com/images/4925784/m_cyclo_vietnamese_cuisine_photo.jpg?q=69d53e2c8071d','https://cdn6.localdatacdn.com/images/4925784/m_cyclo_vietnamese_cuisine_menu.jpg?q=69d53e2c80722']::text[], last_updated = now()
where id = '81967c34-3f24-42f9-813f-d0b45404c37b' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- d7200784-9e05-42c2-8d4c-9fe7a7bbf3dc  da-pan-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/6632273/d_da_pan_danny_s_kitchen_photo.jpg?q=69de9a4a15cfa
--   removed: https://cdn6.localdatacdn.com/images/6632273/m_da_pan_danny_s_kitchen_photo.jpg?q=69de9a4a15d08
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/6632273/d_da_pan_danny_s_kitchen_photo.jpg?q=69de9a4a15cfa', gallery = array['https://cdn6.localdatacdn.com/images/6632273/m_da_pan_danny_s_kitchen_photo.jpg?q=69de9a4a15d08']::text[], last_updated = now()
where id = 'd7200784-9e05-42c2-8d4c-9fe7a7bbf3dc' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 940bb170-4d42-4bf5-882d-9afb50c73152  daiso-japan-chandler  (live)
--   removed: https://www.azcentral.com/gcdn/presto/2023/03/02/PPHX/7d3cc145-01cb-4c0d-a85b-fa4391025623-Daiso053.jpg?crop=3509,1974,x1,y0&width=3200&height=1801&format=pjpg&auto=webp
--   removed: https://www.azcentral.com/gcdn/presto/2023/03/02/PPHX/7d3cc145-01cb-4c0d-a85b-fa4391025623-Daiso053.jpg?crop=3509,1974,x1,y0&width=1600&height=800&format=pjpg&auto=webp
--   removed: https://www.azcentral.com/gcdn/presto/2023/03/02/PPHX/7d3cc145-01cb-4c0d-a85b-fa4391025623-Daiso053.jpg?width=660&height=462&fit=crop&format=pjpg&auto=webp
--   removed: https://www.azcentral.com/gcdn/presto/2023/03/02/PPHX/097eaba7-d96c-456f-9703-11cf77e3b261-Daiso072.jpg?width=660&height=441&fit=crop&format=pjpg&auto=webp
--   removed: https://www.azcentral.com/gcdn/presto/2023/03/02/PPHX/bb34e66d-78b3-4c0a-92fa-1587685dbdb5-Daiso062.jpg?width=660&height=441&fit=crop&format=pjpg&auto=webp
--   removed: https://www.azcentral.com/gcdn/presto/2023/03/02/PPHX/c662e64e-7248-4eb4-af14-de243eb020ba-Daiso054.jpg?width=660&height=439&fit=crop&format=pjpg&auto=webp
update public.businesses set hero_image = 'https://www.azcentral.com/gcdn/presto/2023/03/02/PPHX/7d3cc145-01cb-4c0d-a85b-fa4391025623-Daiso053.jpg?crop=3509,1974,x1,y0&width=3200&height=1801&format=pjpg&auto=webp', gallery = array['https://www.azcentral.com/gcdn/presto/2023/03/02/PPHX/7d3cc145-01cb-4c0d-a85b-fa4391025623-Daiso053.jpg?crop=3509,1974,x1,y0&width=1600&height=800&format=pjpg&auto=webp','https://www.azcentral.com/gcdn/presto/2023/03/02/PPHX/7d3cc145-01cb-4c0d-a85b-fa4391025623-Daiso053.jpg?width=660&height=462&fit=crop&format=pjpg&auto=webp','https://www.azcentral.com/gcdn/presto/2023/03/02/PPHX/097eaba7-d96c-456f-9703-11cf77e3b261-Daiso072.jpg?width=660&height=441&fit=crop&format=pjpg&auto=webp','https://www.azcentral.com/gcdn/presto/2023/03/02/PPHX/bb34e66d-78b3-4c0a-92fa-1587685dbdb5-Daiso062.jpg?width=660&height=441&fit=crop&format=pjpg&auto=webp','https://www.azcentral.com/gcdn/presto/2023/03/02/PPHX/c662e64e-7248-4eb4-af14-de243eb020ba-Daiso054.jpg?width=660&height=439&fit=crop&format=pjpg&auto=webp']::text[], last_updated = now()
where id = '940bb170-4d42-4bf5-882d-9afb50c73152' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- a801862c-0be0-440e-8f8d-a86c17c405f3  daiso-japan-mesa  (live)
--   removed: https://s.yimg.com/bj/7887/7887f32f7262daf9309923dc958b7f9a.jpg
update public.businesses set hero_image = 'https://s.yimg.com/bj/7887/7887f32f7262daf9309923dc958b7f9a.jpg', gallery = '{}'::text[], last_updated = now()
where id = 'a801862c-0be0-440e-8f8d-a86c17c405f3' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 2abc421c-9430-4e99-af5d-50b0b27764d7  daruma-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/5929402/d_daruma_sushi_roll_noodle_photo.jpg?q=69d842ca72a8b
--   removed: https://cdn6.localdatacdn.com/images/5929402/m_daruma_sushi_roll_noodle_photo.jpg?q=69d842ca72a85
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/5929402/d_daruma_sushi_roll_noodle_photo.jpg?q=69d842ca72a8b', gallery = array['https://cdn6.localdatacdn.com/images/5929402/m_daruma_sushi_roll_noodle_photo.jpg?q=69d842ca72a85']::text[], last_updated = now()
where id = '2abc421c-9430-4e99-af5d-50b0b27764d7' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 3225ea6a-d60c-42a9-bfb8-6ff709e62fbe  deer-garden-signature-mesa  (live)
--   removed: https://cdn2.usarestaurants.info/assets/tumbnails/4eadacbbfe668565a459219c9bf170af_-united-states-arizona-maricopa-county-mesa-840111-deer-garden-signatureshtm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/4eadacbbfe668565a459219c9bf170af_-united-states-arizona-maricopa-county-mesa-840111-deer-garden-signatureshtm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/486395a835b3be90eb3759f0c03b0d17_-united-states-arizona-maricopa-county-mesa-840111-deer-garden-signatureshtm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/9d9f41cabbfdb3222aa4900a1c68e754_-united-states-arizona-maricopa-county-mesa-840111-deer-garden-signatureshtm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/724ef30d7b33bd7398313a772ed3fed3_-united-states-arizona-maricopa-county-mesa-840111-deer-garden-signatureshtm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/683699a3f1a990f65f886acce3f9c96b_-united-states-arizona-maricopa-county-mesa-840111-deer-garden-signatureshtm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/4a20f84ac76d0c6e8a58901ad3a4ad50_-united-states-arizona-maricopa-county-mesa-840111-deer-garden-signatureshtm.jpg
update public.businesses set hero_image = 'https://cdn2.usarestaurants.info/assets/tumbnails/4eadacbbfe668565a459219c9bf170af_-united-states-arizona-maricopa-county-mesa-840111-deer-garden-signatureshtm.jpg', gallery = array['https://cdn2.usarestaurants.info/assets/uploads/4eadacbbfe668565a459219c9bf170af_-united-states-arizona-maricopa-county-mesa-840111-deer-garden-signatureshtm.jpg','https://cdn2.usarestaurants.info/assets/uploads/486395a835b3be90eb3759f0c03b0d17_-united-states-arizona-maricopa-county-mesa-840111-deer-garden-signatureshtm.jpg','https://cdn2.usarestaurants.info/assets/uploads/9d9f41cabbfdb3222aa4900a1c68e754_-united-states-arizona-maricopa-county-mesa-840111-deer-garden-signatureshtm.jpg','https://cdn2.usarestaurants.info/assets/uploads/724ef30d7b33bd7398313a772ed3fed3_-united-states-arizona-maricopa-county-mesa-840111-deer-garden-signatureshtm.jpg','https://cdn2.usarestaurants.info/assets/uploads/683699a3f1a990f65f886acce3f9c96b_-united-states-arizona-maricopa-county-mesa-840111-deer-garden-signatureshtm.jpg','https://cdn2.usarestaurants.info/assets/uploads/4a20f84ac76d0c6e8a58901ad3a4ad50_-united-states-arizona-maricopa-county-mesa-840111-deer-garden-signatureshtm.jpg']::text[], last_updated = now()
where id = '3225ea6a-d60c-42a9-bfb8-6ff709e62fbe' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 06e44b15-50ec-489c-b5b3-c37cb0112eaa  denny-s-chandler  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/9524263/d_denny_s_photo.jpg?q=69ca86583416c
--   removed: https://cdn6.localdatacdn.com/images/9524263/m_denny_s_photo.jpg?q=69ca865834167
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/9524263/d_denny_s_photo.jpg?q=69ca86583416c', gallery = array['https://cdn6.localdatacdn.com/images/9524263/m_denny_s_photo.jpg?q=69ca865834167']::text[], last_updated = now()
where id = '06e44b15-50ec-489c-b5b3-c37cb0112eaa' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- e2b2500a-90fe-4b2e-9e28-635c580d7518  diamond-chinese-restaurant-phoenix  (live)
--   removed: https://cdn6.localdatacdn.com/images/5580833/d_diamond_chinese_restaurant_photo.jpg?q=6861eff4bc3b9
--   removed: https://cdn6.localdatacdn.com/images/5580833/m_diamond_chinese_restaurant_photo.jpg?q=6861eff4bc3c4
--   removed: https://cdn6.localdatacdn.com/images/5580833/d_diamond_chinese_restaurant_menu.jpg?q=6861eff4bc3bf
--   removed: https://cdn6.localdatacdn.com/images/5580833/m_diamond_chinese_restaurant_menu.jpg?q=6861eff4bc3c8
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/5580833/d_diamond_chinese_restaurant_photo.jpg?q=6861eff4bc3b9', gallery = array['https://cdn6.localdatacdn.com/images/5580833/m_diamond_chinese_restaurant_photo.jpg?q=6861eff4bc3c4','https://cdn6.localdatacdn.com/images/5580833/d_diamond_chinese_restaurant_menu.jpg?q=6861eff4bc3bf','https://cdn6.localdatacdn.com/images/5580833/m_diamond_chinese_restaurant_menu.jpg?q=6861eff4bc3c8']::text[], last_updated = now()
where id = 'e2b2500a-90fe-4b2e-9e28-635c580d7518' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 19452dfb-9635-4ac8-9b87-6e1de84f533d  diamond-national-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/3717728/d_diamond_s_sports_grille_photo.jpg?q=69d37c6760b99
--   removed: https://cdn6.localdatacdn.com/images/3717728/m_diamond_s_sports_grille_photo.jpg?q=69d37c6760b8d
--   removed: https://cdn6.localdatacdn.com/images/3717728/m_diamond_s_sports_grille_menu.jpg?q=69d37c6760b94
--   removed: https://cdn6.localdatacdn.com/images/3717728/d_diamond_s_sports_grille_menu.jpg?q=69d37c6760b9e
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3717728/d_diamond_s_sports_grille_photo.jpg?q=69d37c6760b99', gallery = array['https://cdn6.localdatacdn.com/images/3717728/m_diamond_s_sports_grille_photo.jpg?q=69d37c6760b8d','https://cdn6.localdatacdn.com/images/3717728/m_diamond_s_sports_grille_menu.jpg?q=69d37c6760b94','https://cdn6.localdatacdn.com/images/3717728/d_diamond_s_sports_grille_menu.jpg?q=69d37c6760b9e']::text[], last_updated = now()
where id = '19452dfb-9635-4ac8-9b87-6e1de84f533d' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- b2435584-eeb6-488d-b7d3-23181bbe52d5  discount-tire-mesa  (suppressed)
--   removed: https://cdn10.localdatacdn.com/az/mesa/14463/original/PdSPaRYeka.jpg
update public.businesses set hero_image = 'https://cdn10.localdatacdn.com/az/mesa/14463/original/PdSPaRYeka.jpg', gallery = '{}'::text[], last_updated = now()
where id = 'b2435584-eeb6-488d-b7d3-23181bbe52d5' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 6be5f55c-4856-4c50-b54a-753698c07c2f  dragon-express-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/3369530/d_dragon_express_photo.jpg?q=69cf37df9b350
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3369530/d_dragon_express_photo.jpg?q=69cf37df9b350', gallery = '{}'::text[], last_updated = now()
where id = '6be5f55c-4856-4c50-b54a-753698c07c2f' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- da2b0a83-274b-4635-90d4-95dada4ac01b  fedex-office-chandler  (suppressed)
--   removed: https://s.yimg.com/bj/d360/d360858b007882ede10c3c3e75e0d55a.jpg
update public.businesses set hero_image = 'https://s.yimg.com/bj/d360/d360858b007882ede10c3c3e75e0d55a.jpg', gallery = '{}'::text[], last_updated = now()
where id = 'da2b0a83-274b-4635-90d4-95dada4ac01b' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- ba095eee-a88f-4961-ae4c-ea6fa5374b62  filiberto-s-mesa  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/3369467/d_filiberto_s_mexican_food_photo.jpg?q=69cf37aae0d8d
--   removed: https://cdn6.localdatacdn.com/images/3369466/d_filiberto_s_mexican_food_photo.jpg?q=69937d6a93305
--   removed: https://cdn6.localdatacdn.com/images/3369467/m_filiberto_s_mexican_food_menu.jpg?q=69cf37aae0d8a
--   removed: https://cdn6.localdatacdn.com/images/3369467/d_filiberto_s_mexican_food_menu.jpg?q=69cf37aae0d91
--   removed: https://cdn6.localdatacdn.com/images/3369467/m_filiberto_s_mexican_food_photo.jpg?q=69cf37aae0d86
--   removed: https://cdn6.localdatacdn.com/images/3369466/m_filiberto_s_mexican_food_menu.jpg?q=69937d6a93302
--   removed: https://cdn6.localdatacdn.com/images/3369466/d_filiberto_s_mexican_food_menu.jpg?q=69937d6a93308
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3369467/d_filiberto_s_mexican_food_photo.jpg?q=69cf37aae0d8d', gallery = array['https://cdn6.localdatacdn.com/images/3369466/d_filiberto_s_mexican_food_photo.jpg?q=69937d6a93305','https://cdn6.localdatacdn.com/images/3369467/m_filiberto_s_mexican_food_menu.jpg?q=69cf37aae0d8a','https://cdn6.localdatacdn.com/images/3369467/d_filiberto_s_mexican_food_menu.jpg?q=69cf37aae0d91','https://cdn6.localdatacdn.com/images/3369467/m_filiberto_s_mexican_food_photo.jpg?q=69cf37aae0d86','https://cdn6.localdatacdn.com/images/3369466/m_filiberto_s_mexican_food_menu.jpg?q=69937d6a93302','https://cdn6.localdatacdn.com/images/3369466/d_filiberto_s_mexican_food_menu.jpg?q=69937d6a93308']::text[], last_updated = now()
where id = 'ba095eee-a88f-4961-ae4c-ea6fa5374b62' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 93ffd64a-b04b-4320-a68f-fd803a23f84e  firehouse-subs-mesa  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/14830/d_firehouse_subs_mckellips_marketplace_photo.jpg?q=69cbbe070120c
--   removed: https://cdn6.localdatacdn.com/images/14830/m_firehouse_subs_mckellips_marketplace_photo.jpg?q=69cbbe0701207
--   removed: https://cdn6.localdatacdn.com/images/14830/m_firehouse_subs_mckellips_marketplace_menu.jpg?q=69cbbe070120f
--   removed: https://cdn6.localdatacdn.com/images/14830/d_firehouse_subs_mckellips_marketplace_menu.jpg?q=69cbbe0701213
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/14830/d_firehouse_subs_mckellips_marketplace_photo.jpg?q=69cbbe070120c', gallery = array['https://cdn6.localdatacdn.com/images/14830/m_firehouse_subs_mckellips_marketplace_photo.jpg?q=69cbbe0701207','https://cdn6.localdatacdn.com/images/14830/m_firehouse_subs_mckellips_marketplace_menu.jpg?q=69cbbe070120f','https://cdn6.localdatacdn.com/images/14830/d_firehouse_subs_mckellips_marketplace_menu.jpg?q=69cbbe0701213']::text[], last_updated = now()
where id = '93ffd64a-b04b-4320-a68f-fd803a23f84e' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- b340e2ae-a57e-4bb9-9292-4a89cb90cc78  fry-s-fuel-peoria  (suppressed)
--   removed: https://cdn10.localdatacdn.com/az/peoria/2219963/original/HFqgASuBgb.jpeg
update public.businesses set hero_image = 'https://cdn10.localdatacdn.com/az/peoria/2219963/original/HFqgASuBgb.jpeg', gallery = '{}'::text[], last_updated = now()
where id = 'b340e2ae-a57e-4bb9-9292-4a89cb90cc78' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- bdc8db49-277a-4799-95ef-1602063c89d8  gangnam-bbq-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/4988474/d_gangnam_bbq_photo.jpg?q=6830b06d0e96d
--   removed: https://cdn6.localdatacdn.com/images/4988474/m_gangnam_bbq_photo.jpg?q=6830b06d0e967
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/4988474/d_gangnam_bbq_photo.jpg?q=6830b06d0e96d', gallery = array['https://cdn6.localdatacdn.com/images/4988474/m_gangnam_bbq_photo.jpg?q=6830b06d0e967']::text[], last_updated = now()
where id = 'bdc8db49-277a-4799-95ef-1602063c89d8' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 36a901a2-03ab-4e2f-892a-76507d741221  gen-korean-bbq-chandler  (live)
--   removed: https://cdn6.localdatacdn.com/images/7694588/d_gen_korean_bbq_house_photo.jpg?q=69b4f56974287
--   removed: https://cdn6.localdatacdn.com/images/7694588/m_gen_korean_bbq_house_photo.jpg?q=69b4f5697427d
--   removed: https://cdn6.localdatacdn.com/images/7694588/m_gen_korean_bbq_house_menu.jpg?q=69b4f56974283
--   removed: https://cdn6.localdatacdn.com/images/7694588/d_gen_korean_bbq_house_menu.jpg?q=69b4f5697428e
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/7694588/d_gen_korean_bbq_house_photo.jpg?q=69b4f56974287', gallery = array['https://cdn6.localdatacdn.com/images/7694588/m_gen_korean_bbq_house_photo.jpg?q=69b4f5697427d','https://cdn6.localdatacdn.com/images/7694588/m_gen_korean_bbq_house_menu.jpg?q=69b4f56974283','https://cdn6.localdatacdn.com/images/7694588/d_gen_korean_bbq_house_menu.jpg?q=69b4f5697428e']::text[], last_updated = now()
where id = '36a901a2-03ab-4e2f-892a-76507d741221' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 01e96fb7-db14-43e8-a3c2-04ea57d1e24e  global-courier-express-mesa  (live)
--   removed: https://cdn10.localdatacdn.com/az/mesa/9472976/original/YhXAvG9Ivt.jpeg
update public.businesses set hero_image = 'https://cdn10.localdatacdn.com/az/mesa/9472976/original/YhXAvG9Ivt.jpeg', gallery = '{}'::text[], last_updated = now()
where id = '01e96fb7-db14-43e8-a3c2-04ea57d1e24e' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 83fb1809-d69d-418d-b548-c1fb0414c38d  golden-gate-chinese-restaurant-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/3365965/d_golden_gate_chinese_restaurant_photo.jpg?q=69cf2c1444be4
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3365965/d_golden_gate_chinese_restaurant_photo.jpg?q=69cf2c1444be4', gallery = '{}'::text[], last_updated = now()
where id = '83fb1809-d69d-418d-b548-c1fb0414c38d' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- ce629380-02cd-42ad-b328-07b518e69674  grand-dragon-glendale  (live)
--   removed: https://cdn6.localdatacdn.com/images/3369012/d_grand_dragon_photo.jpg?q=69d5d0838d377
--   removed: https://cdn6.localdatacdn.com/images/3369012/m_grand_dragon_photo.jpg?q=69d5d0838d372
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3369012/d_grand_dragon_photo.jpg?q=69d5d0838d377', gallery = array['https://cdn6.localdatacdn.com/images/3369012/m_grand_dragon_photo.jpg?q=69d5d0838d372']::text[], last_updated = now()
where id = 'ce629380-02cd-42ad-b328-07b518e69674' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 9504bea3-7cb0-4e2f-84b9-a510fbe51586  great-wall-cuisine-phoenix  (live)
--   removed: https://cdn6.localdatacdn.com/images/3369056/d_great_wall_cuisine_photo.jpg?q=69cf366176ae5
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3369056/d_great_wall_cuisine_photo.jpg?q=69cf366176ae5', gallery = '{}'::text[], last_updated = now()
where id = '9504bea3-7cb0-4e2f-84b9-a510fbe51586' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- b7a2605d-8ad4-4af0-a032-d3b0a58a3ed4  h-and-r-block-peoria  (suppressed)
--   removed: https://cdn8.localdatacdn.com/az/peoria/983843/original/Pg2iTn1HQN.jpg
update public.businesses set hero_image = 'https://cdn8.localdatacdn.com/az/peoria/983843/original/Pg2iTn1HQN.jpg', gallery = '{}'::text[], last_updated = now()
where id = 'b7a2605d-8ad4-4af0-a032-d3b0a58a3ed4' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 4020b094-2baf-4f2f-9875-ced145ac155e  h-mart-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/5926113/d_h_mart_mesa_photo.jpg?q=69d839565cd44
--   removed: https://cdn6.localdatacdn.com/images/5926113/m_h_mart_mesa_photo.jpg?q=69d839565cd3b
--   removed: https://cdn6.localdatacdn.com/images/5926113/m_h_mart_mesa_menu.jpg?q=69d839565cd40
--   removed: https://cdn6.localdatacdn.com/images/5926113/d_h_mart_mesa_menu.jpg?q=69d839565cd48
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/5926113/d_h_mart_mesa_photo.jpg?q=69d839565cd44', gallery = array['https://cdn6.localdatacdn.com/images/5926113/m_h_mart_mesa_photo.jpg?q=69d839565cd3b','https://cdn6.localdatacdn.com/images/5926113/m_h_mart_mesa_menu.jpg?q=69d839565cd40','https://cdn6.localdatacdn.com/images/5926113/d_h_mart_mesa_menu.jpg?q=69d839565cd48']::text[], last_updated = now()
where id = '4020b094-2baf-4f2f-9875-ced145ac155e' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 924c9770-405c-4f8b-a6ef-a874b60c21f4  happy-bao-s-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/5005213/d_happy_bao_s_photo.jpg?q=69d616251da04
--   removed: https://cdn6.localdatacdn.com/images/5005213/m_happy_bao_s_photo.jpg?q=69d616251d9fa
--   removed: https://cdn6.localdatacdn.com/images/5005213/m_happy_bao_s_menu.jpg?q=69d616251da00
--   removed: https://cdn6.localdatacdn.com/images/5005213/d_happy_bao_s_menu.jpg?q=69d616251da08
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/5005213/d_happy_bao_s_photo.jpg?q=69d616251da04', gallery = array['https://cdn6.localdatacdn.com/images/5005213/m_happy_bao_s_photo.jpg?q=69d616251d9fa','https://cdn6.localdatacdn.com/images/5005213/m_happy_bao_s_menu.jpg?q=69d616251da00','https://cdn6.localdatacdn.com/images/5005213/d_happy_bao_s_menu.jpg?q=69d616251da08']::text[], last_updated = now()
where id = '924c9770-405c-4f8b-a6ef-a874b60c21f4' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- f0eef3c3-5177-4aa0-9017-7e59fe9918ea  hi-tech-dentistry-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/8536972/m_hi_tech_dentistry_photo.jpg?q=6913917ea61eb
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/8536972/m_hi_tech_dentistry_photo.jpg?q=6913917ea61eb', gallery = '{}'::text[], last_updated = now()
where id = 'f0eef3c3-5177-4aa0-9017-7e59fe9918ea' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 312c6858-8c6a-47d5-a34a-2fe93519d945  hodori-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/3371019/d_hodori_photo.jpg?q=69cf3c6d90856
--   removed: https://cdn6.localdatacdn.com/images/3371019/m_hodori_photo.jpg?q=69cf3c6d90863
--   removed: https://cdn6.localdatacdn.com/images/3371019/d_hodori_menu.jpg?q=69cf3c6d9085c
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3371019/d_hodori_photo.jpg?q=69cf3c6d90856', gallery = array['https://cdn6.localdatacdn.com/images/3371019/m_hodori_photo.jpg?q=69cf3c6d90863','https://cdn6.localdatacdn.com/images/3371019/d_hodori_menu.jpg?q=69cf3c6d9085c']::text[], last_updated = now()
where id = '312c6858-8c6a-47d5-a34a-2fe93519d945' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 5ae3bdbe-44b0-4808-8159-cee0e3b8b028  hong-kong-cafe-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/3369514/d_best_hong_kong_dining_photo.jpg?q=69cf37d2cafed
--   removed: https://cdn6.localdatacdn.com/images/3369514/d_best_hong_kong_dining_menu.jpg?q=69cf37d2caff2
--   removed: https://cdn6.localdatacdn.com/images/3369514/m_best_hong_kong_dining_menu.jpg?q=69cf37d2caff6
--   removed: https://cdn6.localdatacdn.com/images/3369514/m_best_hong_kong_dining_photo.jpg?q=69cf37d2cafe6
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3369514/d_best_hong_kong_dining_photo.jpg?q=69cf37d2cafed', gallery = array['https://cdn6.localdatacdn.com/images/3369514/d_best_hong_kong_dining_menu.jpg?q=69cf37d2caff2','https://cdn6.localdatacdn.com/images/3369514/m_best_hong_kong_dining_menu.jpg?q=69cf37d2caff6','https://cdn6.localdatacdn.com/images/3369514/m_best_hong_kong_dining_photo.jpg?q=69cf37d2cafe6']::text[], last_updated = now()
where id = '5ae3bdbe-44b0-4808-8159-cee0e3b8b028' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 9cd5e0ab-a3d3-4713-bd22-94a08742bd2f  hong-kong-gifts-mesa  (live)
--   removed: https://cdn10.localdatacdn.com/az/mesa/6830550/original/ApTdsMBBQO.jpeg
update public.businesses set hero_image = 'https://cdn10.localdatacdn.com/az/mesa/6830550/original/ApTdsMBBQO.jpeg', gallery = '{}'::text[], last_updated = now()
where id = '9cd5e0ab-a3d3-4713-bd22-94a08742bd2f' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 4cedfb65-7cd7-4712-8a7f-603d13ba8625  hot-wok-chinese-restaurant-chandler  (live)
--   removed: https://cdn6.localdatacdn.com/images/3365980/d_hot_wok_chinese_restaurant_photo.jpg?q=69cf2c2243805
--   removed: https://cdn6.localdatacdn.com/images/3365980/m_hot_wok_chinese_restaurant_photo.jpg?q=69cf2c22437ff
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3365980/d_hot_wok_chinese_restaurant_photo.jpg?q=69cf2c2243805', gallery = array['https://cdn6.localdatacdn.com/images/3365980/m_hot_wok_chinese_restaurant_photo.jpg?q=69cf2c22437ff']::text[], last_updated = now()
where id = '4cedfb65-7cd7-4712-8a7f-603d13ba8625' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 78e0a7d4-6455-46f4-aae6-0746f3070cd2  hue-gourmet-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/4901555/d_bun_bo_hue_photo.jpg?q=69d4dbc1bfd64
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/4901555/d_bun_bo_hue_photo.jpg?q=69d4dbc1bfd64', gallery = '{}'::text[], last_updated = now()
where id = '78e0a7d4-6455-46f4-aae6-0746f3070cd2' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 3ab8230f-4a7c-4b1a-9f8b-c25855a522ba  hung-s-hair-design-by-victor-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/3898521/m_hung_s_hair_design_photo.jpg?q=68b6894195865
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3898521/m_hung_s_hair_design_photo.jpg?q=68b6894195865', gallery = '{}'::text[], last_updated = now()
where id = '3ab8230f-4a7c-4b1a-9f8b-c25855a522ba' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 87a0d34f-7588-483f-b3ff-ba5b7f2103c6  hungs-hair-design-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/3898521/m_hung_s_hair_design_photo.jpg?q=68b6894195865
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3898521/m_hung_s_hair_design_photo.jpg?q=68b6894195865', gallery = '{}'::text[], last_updated = now()
where id = '87a0d34f-7588-483f-b3ff-ba5b7f2103c6' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 1de517f3-b136-43ef-95b2-c01210739f75  ikkyu-tucson  (live)
--   removed: https://cdn6.localdatacdn.com/images/3365285/d_ikkyu_photo.jpg?q=69cf29c57bb3f
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3365285/d_ikkyu_photo.jpg?q=69cf29c57bb3f', gallery = '{}'::text[], last_updated = now()
where id = '1de517f3-b136-43ef-95b2-c01210739f75' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- ed5c9bb7-b3a8-4d3a-a5e3-685a3b082484  jack-in-the-box-chandler  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/15538/d_jack_in_the_box_photo.jpg?q=69cbbed4c462d
--   removed: https://cdn6.localdatacdn.com/images/15534/d_jack_in_the_box_photo.jpg?q=69cbbecf51b0b
--   removed: https://cdn6.localdatacdn.com/images/15538/m_jack_in_the_box_photo.jpg?q=69cbbed4c4629
--   removed: https://cdn6.localdatacdn.com/images/15534/m_jack_in_the_box_photo.jpg?q=69cbbecf51b07
--   removed: https://cdn6.localdatacdn.com/images/15538/m_jack_in_the_box_menu.jpg?q=69cbbed4c4630
--   removed: https://cdn6.localdatacdn.com/images/15538/d_jack_in_the_box_menu.jpg?q=69cbbed4c4632
--   removed: https://cdn6.localdatacdn.com/images/15534/m_jack_in_the_box_menu.jpg?q=69cbbecf51b0c
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/15538/d_jack_in_the_box_photo.jpg?q=69cbbed4c462d', gallery = array['https://cdn6.localdatacdn.com/images/15534/d_jack_in_the_box_photo.jpg?q=69cbbecf51b0b','https://cdn6.localdatacdn.com/images/15538/m_jack_in_the_box_photo.jpg?q=69cbbed4c4629','https://cdn6.localdatacdn.com/images/15534/m_jack_in_the_box_photo.jpg?q=69cbbecf51b07','https://cdn6.localdatacdn.com/images/15538/m_jack_in_the_box_menu.jpg?q=69cbbed4c4630','https://cdn6.localdatacdn.com/images/15538/d_jack_in_the_box_menu.jpg?q=69cbbed4c4632','https://cdn6.localdatacdn.com/images/15534/m_jack_in_the_box_menu.jpg?q=69cbbecf51b0c']::text[], last_updated = now()
where id = 'ed5c9bb7-b3a8-4d3a-a5e3-685a3b082484' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- ac8db215-2b6e-4e4b-81da-b002f139dfd4  jack-in-the-box-mesa  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/14873/d_jack_in_the_box_photo.jpg?q=69cbbe3156b3e
--   removed: https://cdn6.localdatacdn.com/images/14873/m_jack_in_the_box_photo.jpg?q=69cbbe3156b39
--   removed: https://cdn6.localdatacdn.com/images/14873/d_jack_in_the_box_menu.jpg?q=69cbbe3156b41
--   removed: https://cdn6.localdatacdn.com/images/14873/m_jack_in_the_box_menu.jpg?q=69cbbe3156b43
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/14873/d_jack_in_the_box_photo.jpg?q=69cbbe3156b3e', gallery = array['https://cdn6.localdatacdn.com/images/14873/m_jack_in_the_box_photo.jpg?q=69cbbe3156b39','https://cdn6.localdatacdn.com/images/14873/d_jack_in_the_box_menu.jpg?q=69cbbe3156b41','https://cdn6.localdatacdn.com/images/14873/m_jack_in_the_box_menu.jpg?q=69cbbe3156b43']::text[], last_updated = now()
where id = 'ac8db215-2b6e-4e4b-81da-b002f139dfd4' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- c114e3a1-f6d5-49d4-b52c-5920ca44cd5a  kickin-crab-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/9454714/d_the_kickin_crab_mesa_photo.jpg?q=69bda00d20f0a
--   removed: https://cdn6.localdatacdn.com/images/9454714/m_the_kickin_crab_mesa_photo.jpg?q=69bda00d20f06
--   removed: https://cdn6.localdatacdn.com/images/9454714/m_the_kickin_crab_mesa_menu.jpg?q=69bda00d20efd
--   removed: https://cdn6.localdatacdn.com/images/9454714/d_the_kickin_crab_mesa_menu.jpg?q=69bda00d20f03
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/9454714/d_the_kickin_crab_mesa_photo.jpg?q=69bda00d20f0a', gallery = array['https://cdn6.localdatacdn.com/images/9454714/m_the_kickin_crab_mesa_photo.jpg?q=69bda00d20f06','https://cdn6.localdatacdn.com/images/9454714/m_the_kickin_crab_mesa_menu.jpg?q=69bda00d20efd','https://cdn6.localdatacdn.com/images/9454714/d_the_kickin_crab_mesa_menu.jpg?q=69bda00d20f03']::text[], last_updated = now()
where id = 'c114e3a1-f6d5-49d4-b52c-5920ca44cd5a' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 471b79ef-e1ef-4118-9a71-4a5cc6c3f205  kim-s-chinese-kitchen-phoenix  (live)
--   removed: https://cdn6.localdatacdn.com/images/4903528/d_kims_chinese_kitchen_photo.jpg?q=69d4e26c8cc15
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/4903528/d_kims_chinese_kitchen_photo.jpg?q=69d4e26c8cc15', gallery = '{}'::text[], last_updated = now()
where id = '471b79ef-e1ef-4118-9a71-4a5cc6c3f205' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 3e86a967-4e68-489c-8f81-bc0a555892fd  king-s-chef-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/4981096/d_king_s_chef_chinese_food_photo.jpg?q=69d5dd6bd06ae
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/4981096/d_king_s_chef_chinese_food_photo.jpg?q=69d5dd6bd06ae', gallery = '{}'::text[], last_updated = now()
where id = '3e86a967-4e68-489c-8f81-bc0a555892fd' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- fc85c038-938c-4d1f-ac0c-3a042c1c8130  king-wong-chinese-food-phoenix  (live)
--   removed: https://cdn6.localdatacdn.com/images/3365985/d_king_wong_chinese_food_photo.jpg?q=69cf2c257fcbe
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3365985/d_king_wong_chinese_food_photo.jpg?q=69cf2c257fcbe', gallery = '{}'::text[], last_updated = now()
where id = 'fc85c038-938c-4d1f-ac0c-3a042c1c8130' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 9c0995e2-0d7c-4a04-94fa-1f7d35f2f40f  kisses-nails-chandler  (live)
--   removed: https://cdn6.localdatacdn.com/images/3899066/m_kisses_nails_photo.jpg?q=6984f8a510714
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3899066/m_kisses_nails_photo.jpg?q=6984f8a510714', gallery = '{}'::text[], last_updated = now()
where id = '9c0995e2-0d7c-4a04-94fa-1f7d35f2f40f' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- ddd466f9-c95c-4557-a160-0c1842837caa  korea-mart-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/5926113/d_h_mart_mesa_photo.jpg?q=69d839565cd44
--   removed: https://cdn6.localdatacdn.com/images/5926113/m_h_mart_mesa_photo.jpg?q=69d839565cd3b
--   removed: https://cdn6.localdatacdn.com/images/5926113/m_h_mart_mesa_menu.jpg?q=69d839565cd40
--   removed: https://cdn6.localdatacdn.com/images/5926113/d_h_mart_mesa_menu.jpg?q=69d839565cd48
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/5926113/d_h_mart_mesa_photo.jpg?q=69d839565cd44', gallery = array['https://cdn6.localdatacdn.com/images/5926113/m_h_mart_mesa_photo.jpg?q=69d839565cd3b','https://cdn6.localdatacdn.com/images/5926113/m_h_mart_mesa_menu.jpg?q=69d839565cd40','https://cdn6.localdatacdn.com/images/5926113/d_h_mart_mesa_menu.jpg?q=69d839565cd48']::text[], last_updated = now()
where id = 'ddd466f9-c95c-4557-a160-0c1842837caa' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 7259e2a0-7bcd-4eb8-9c70-3120f0d5787b  krispy-kreme-mesa  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/14797/d_krispy_kreme_photo.jpg?q=69cbbde3889ad
--   removed: https://cdn6.localdatacdn.com/images/14796/d_krispy_kreme_photo.jpg?q=69de32ffb7531
--   removed: https://cdn6.localdatacdn.com/images/14797/m_krispy_kreme_photo.jpg?q=69cbbde3889a7
--   removed: https://cdn6.localdatacdn.com/images/14796/m_krispy_kreme_photo.jpg?q=69de32ffb752c
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/14797/d_krispy_kreme_photo.jpg?q=69cbbde3889ad', gallery = array['https://cdn6.localdatacdn.com/images/14796/d_krispy_kreme_photo.jpg?q=69de32ffb7531','https://cdn6.localdatacdn.com/images/14797/m_krispy_kreme_photo.jpg?q=69cbbde3889a7','https://cdn6.localdatacdn.com/images/14796/m_krispy_kreme_photo.jpg?q=69de32ffb752c']::text[], last_updated = now()
where id = '7259e2a0-7bcd-4eb8-9c70-3120f0d5787b' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 3d7cf4cb-aebc-4a20-8d36-ef7725eb2bfe  kura-sushi-chandler  (live)
--   removed: https://cdn6.localdatacdn.com/images/6497364/d_kura_revolving_sushi_bar_photo.jpg?q=69da2ca68e850
--   removed: https://cdn6.localdatacdn.com/images/6497364/m_kura_revolving_sushi_bar_photo.jpg?q=69da2ca68e84b
--   removed: https://cdn6.localdatacdn.com/images/6497364/m_kura_revolving_sushi_bar_menu.jpg?q=69da2ca68e855
--   removed: https://cdn6.localdatacdn.com/images/6497364/d_kura_revolving_sushi_bar_menu.jpg?q=69da2ca68e857
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/6497364/d_kura_revolving_sushi_bar_photo.jpg?q=69da2ca68e850', gallery = array['https://cdn6.localdatacdn.com/images/6497364/m_kura_revolving_sushi_bar_photo.jpg?q=69da2ca68e84b','https://cdn6.localdatacdn.com/images/6497364/m_kura_revolving_sushi_bar_menu.jpg?q=69da2ca68e855','https://cdn6.localdatacdn.com/images/6497364/d_kura_revolving_sushi_bar_menu.jpg?q=69da2ca68e857']::text[], last_updated = now()
where id = '3d7cf4cb-aebc-4a20-8d36-ef7725eb2bfe' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- d2210655-ced5-46e3-946e-bd3ef9da021a  kwan-s-sampan-restaurant-mesa  (live)
--   removed: https://cdn7.localdatacdn.com/az/mesa/3370047/original/bDAYzaklba.jpg
--   removed: https://cdn8.localdatacdn.com/az/mesa/3370047/original/Ubp6C8eSjs.jpg
update public.businesses set hero_image = 'https://cdn7.localdatacdn.com/az/mesa/3370047/original/bDAYzaklba.jpg', gallery = array['https://cdn8.localdatacdn.com/az/mesa/3370047/original/Ubp6C8eSjs.jpg']::text[], last_updated = now()
where id = 'd2210655-ced5-46e3-946e-bd3ef9da021a' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 020beaa7-224c-45bc-98bf-1296904e8af0  kwan-wok-chinese-fast-food-phoenix  (live)
--   removed: https://cdn6.localdatacdn.com/images/3369061/d_kwan_wok_chinese_fast_food_photo.jpg?q=69cf3667392c9
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3369061/d_kwan_wok_chinese_fast_food_photo.jpg?q=69cf3667392c9', gallery = '{}'::text[], last_updated = now()
where id = '020beaa7-224c-45bc-98bf-1296904e8af0' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- f50e3106-1d4b-438d-a5d6-433f2ebbb744  lee-lee-oriental-supermarket-chandler  (live)
--   removed: https://cdn10.localdatacdn.com/az/chandler/2398827/original/IVr9gYBzHb.jpg
update public.businesses set hero_image = 'https://cdn10.localdatacdn.com/az/chandler/2398827/original/IVr9gYBzHb.jpg', gallery = '{}'::text[], last_updated = now()
where id = 'f50e3106-1d4b-438d-a5d6-433f2ebbb744' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- c6b50c4e-febd-4bfe-9b3a-933f351060b5  lee-lee-oriental-supermarket-peoria  (live)
--   removed: https://cdn9.localdatacdn.com/az/peoria/2399217/original/zMGtYEmaXA.jpg
update public.businesses set hero_image = 'https://cdn9.localdatacdn.com/az/peoria/2399217/original/zMGtYEmaXA.jpg', gallery = '{}'::text[], last_updated = now()
where id = 'c6b50c4e-febd-4bfe-9b3a-933f351060b5' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 5e304420-2792-4fd3-8d29-c849b9715274  lee-lee-oriental-supermarket-tucson  (live)
--   removed: https://cdn10.localdatacdn.com/az/tucson/2398605/original/P2Hnkj4jvG.jpg
update public.businesses set hero_image = 'https://cdn10.localdatacdn.com/az/tucson/2398605/original/P2Hnkj4jvG.jpg', gallery = '{}'::text[], last_updated = now()
where id = '5e304420-2792-4fd3-8d29-c849b9715274' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- fa84e1c6-2eb1-4e74-b806-6d1eb3bc50e9  lee-s-sandwiches-chandler  (live)
--   removed: https://cdn6.localdatacdn.com/images/3369360/d_lee_s_sandwiches_photo.jpg?q=69cf3799df725
--   removed: https://cdn6.localdatacdn.com/images/3369360/m_lee_s_sandwiches_photo.jpg?q=69cf3799df71d
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3369360/d_lee_s_sandwiches_photo.jpg?q=69cf3799df725', gallery = array['https://cdn6.localdatacdn.com/images/3369360/m_lee_s_sandwiches_photo.jpg?q=69cf3799df71d']::text[], last_updated = now()
where id = 'fa84e1c6-2eb1-4e74-b806-6d1eb3bc50e9' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 4747ee06-bc0e-4a23-9397-7bddd2a1362a  little-caesars-mesa  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/14725/d_little_caesars_pizza_photo.jpg?q=69cbbda14f8ae
--   removed: https://cdn6.localdatacdn.com/images/14729/d_little_caesars_pizza_photo.jpg?q=69cbbda5cd9e2
--   removed: https://cdn6.localdatacdn.com/images/14723/d_little_caesars_pizza_photo.jpg?q=69cbbda153d44
--   removed: https://cdn6.localdatacdn.com/images/14725/m_little_caesars_pizza_photo.jpg?q=69cbbda14f8a6
--   removed: https://cdn6.localdatacdn.com/images/14729/m_little_caesars_pizza_photo.jpg?q=69cbbda5cd9de
--   removed: https://cdn6.localdatacdn.com/images/14723/m_little_caesars_pizza_photo.jpg?q=69cbbda153d3e
--   removed: https://cdn6.localdatacdn.com/images/14725/m_little_caesars_pizza_menu.jpg?q=69cbbda14f8aa
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/14725/d_little_caesars_pizza_photo.jpg?q=69cbbda14f8ae', gallery = array['https://cdn6.localdatacdn.com/images/14729/d_little_caesars_pizza_photo.jpg?q=69cbbda5cd9e2','https://cdn6.localdatacdn.com/images/14723/d_little_caesars_pizza_photo.jpg?q=69cbbda153d44','https://cdn6.localdatacdn.com/images/14725/m_little_caesars_pizza_photo.jpg?q=69cbbda14f8a6','https://cdn6.localdatacdn.com/images/14729/m_little_caesars_pizza_photo.jpg?q=69cbbda5cd9de','https://cdn6.localdatacdn.com/images/14723/m_little_caesars_pizza_photo.jpg?q=69cbbda153d3e','https://cdn6.localdatacdn.com/images/14725/m_little_caesars_pizza_menu.jpg?q=69cbbda14f8aa']::text[], last_updated = now()
where id = '4747ee06-bc0e-4a23-9397-7bddd2a1362a' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 303b3323-c331-42be-99dc-4ddaee6c829f  little-caesars-peoria  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/18248/d_little_caesars_pizza_photo.jpg?q=69cbc1c29a71a
--   removed: https://cdn6.localdatacdn.com/images/18248/m_little_caesars_pizza_photo.jpg?q=69cbc1c29a714
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/18248/d_little_caesars_pizza_photo.jpg?q=69cbc1c29a71a', gallery = array['https://cdn6.localdatacdn.com/images/18248/m_little_caesars_pizza_photo.jpg?q=69cbc1c29a714']::text[], last_updated = now()
where id = '303b3323-c331-42be-99dc-4ddaee6c829f' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- e3f84876-3364-43b2-a9c7-22fe9df26744  liyuen-phoenix  (live)
--   removed: https://cdn6.localdatacdn.com/images/3490541/d_liyuen_photo.jpg?q=69d0cbc94c3b4
--   removed: https://cdn6.localdatacdn.com/images/3490541/m_liyuen_photo.jpg?q=69d0cbc94c3b0
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3490541/d_liyuen_photo.jpg?q=69d0cbc94c3b4', gallery = array['https://cdn6.localdatacdn.com/images/3490541/m_liyuen_photo.jpg?q=69d0cbc94c3b0']::text[], last_updated = now()
where id = 'e3f84876-3364-43b2-a9c7-22fe9df26744' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- c2d81cb3-6b4c-4579-8b41-e99a24dccd93  mayflower-chinese-cuisine-chandler  (live)
--   removed: https://cdn6.localdatacdn.com/images/5261936/d_mayflower_chinese_cuisine_photo.jpg?q=69d6b4648e393
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/5261936/d_mayflower_chinese_cuisine_photo.jpg?q=69d6b4648e393', gallery = array['https://img1.wsimg.com/isteam/ip/8ce8979d-cba1-4251-8e2f-23ab1b925412/mui%27s%20potstickers.jpeg']::text[], last_updated = now()
where id = 'c2d81cb3-6b4c-4579-8b41-e99a24dccd93' and hero_image is not distinct from NULL and gallery = array['https://img1.wsimg.com/isteam/ip/8ce8979d-cba1-4251-8e2f-23ab1b925412/mui%27s%20potstickers.jpeg']::text[];

-- 856dbe8d-957d-454d-8605-e226eb6b0a81  mcdonald-s-chandler  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/15398/d_mcdonald_s_photo.jpg?q=69cbbe5f4c080
--   removed: https://cdn6.localdatacdn.com/images/7301408/d_mcdonald_s_photo.jpg?q=69b39595a2601
--   removed: https://cdn6.localdatacdn.com/images/15398/m_mcdonald_s_photo.jpg?q=69cbbe5f4c07b
--   removed: https://cdn6.localdatacdn.com/images/7301408/m_mcdonald_s_photo.jpg?q=69b39595a25fb
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/15398/d_mcdonald_s_photo.jpg?q=69cbbe5f4c080', gallery = array['https://cdn6.localdatacdn.com/images/7301408/d_mcdonald_s_photo.jpg?q=69b39595a2601','https://cdn6.localdatacdn.com/images/15398/m_mcdonald_s_photo.jpg?q=69cbbe5f4c07b','https://cdn6.localdatacdn.com/images/7301408/m_mcdonald_s_photo.jpg?q=69b39595a25fb']::text[], last_updated = now()
where id = '856dbe8d-957d-454d-8605-e226eb6b0a81' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 209bccce-422b-462c-956e-1366a7690889  mcdonald-s-mesa  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/14665/d_mcdonald_s_photo.jpg?q=69cbbd5ee8663
--   removed: https://cdn6.localdatacdn.com/images/14665/m_mcdonald_s_photo.jpg?q=69cbbd5ee8669
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/14665/d_mcdonald_s_photo.jpg?q=69cbbd5ee8663', gallery = array['https://cdn6.localdatacdn.com/images/14665/m_mcdonald_s_photo.jpg?q=69cbbd5ee8669']::text[], last_updated = now()
where id = '209bccce-422b-462c-956e-1366a7690889' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 7a723377-7e86-4278-8ac5-04eb41ad8c72  meet-fresh-chandler  (live)
--   removed: https://cdn6.localdatacdn.com/images/6446015/d_meet_fresh_photo.jpg?q=69b07daab17bf
--   removed: https://cdn6.localdatacdn.com/images/6446015/m_meet_fresh_photo.jpg?q=69b07daab17b6
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/6446015/d_meet_fresh_photo.jpg?q=69b07daab17bf', gallery = array['https://cdn6.localdatacdn.com/images/6446015/m_meet_fresh_photo.jpg?q=69b07daab17b6']::text[], last_updated = now()
where id = '7a723377-7e86-4278-8ac5-04eb41ad8c72' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- f0e257c1-d51a-4931-9704-99f7f25daa8c  meet-fresh-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/6983188/d_meet_fresh_photo.jpg?q=68b6020ce8ee2
--   removed: https://cdn6.localdatacdn.com/images/6983188/m_meet_fresh_photo.jpg?q=68b6020ce8eef
--   removed: https://cdn6.localdatacdn.com/images/6983188/m_meet_fresh_menu.jpg?q=68b6020ce8ee7
--   removed: https://cdn6.localdatacdn.com/images/6983188/d_meet_fresh_menu.jpg?q=68b6020ce8eea
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/6983188/d_meet_fresh_photo.jpg?q=68b6020ce8ee2', gallery = array['https://cdn6.localdatacdn.com/images/6983188/m_meet_fresh_photo.jpg?q=68b6020ce8eef','https://cdn6.localdatacdn.com/images/6983188/m_meet_fresh_menu.jpg?q=68b6020ce8ee7','https://cdn6.localdatacdn.com/images/6983188/d_meet_fresh_menu.jpg?q=68b6020ce8eea']::text[], last_updated = now()
where id = 'f0e257c1-d51a-4931-9704-99f7f25daa8c' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- f21f2aec-49a9-4ab8-b92b-04fde6e01186  mekong-supermarket-mesa  (live)
--   removed: https://cdn10.localdatacdn.com/az/mesa/2400025/original/ybSPdREF0B.jpg
update public.businesses set hero_image = 'https://cdn10.localdatacdn.com/az/mesa/2400025/original/ybSPdREF0B.jpg', gallery = '{}'::text[], last_updated = now()
where id = 'f21f2aec-49a9-4ab8-b92b-04fde6e01186' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 98955ed8-04e8-4833-afc4-2ede304c1165  mekong-vietnamese-sandwiches-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/3371017/d_mekong_sandwiches_photo.jpg?q=69cf3c6b179f3
--   removed: https://cdn6.localdatacdn.com/images/3371017/m_mekong_sandwiches_photo.jpg?q=69cf3c6b179ed
--   removed: https://cdn6.localdatacdn.com/images/3371017/d_mekong_sandwiches_menu.jpg?q=69cf3c6b179f8
--   removed: https://cdn6.localdatacdn.com/images/3371017/m_mekong_sandwiches_menu.jpg?q=69cf3c6b179fe
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3371017/d_mekong_sandwiches_photo.jpg?q=69cf3c6b179f3', gallery = array['https://cdn6.localdatacdn.com/images/3371017/m_mekong_sandwiches_photo.jpg?q=69cf3c6b179ed','https://cdn6.localdatacdn.com/images/3371017/d_mekong_sandwiches_menu.jpg?q=69cf3c6b179f8','https://cdn6.localdatacdn.com/images/3371017/m_mekong_sandwiches_menu.jpg?q=69cf3c6b179fe']::text[], last_updated = now()
where id = '98955ed8-04e8-4833-afc4-2ede304c1165' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 69923fa2-5f9c-474f-9b47-b259328a39c3  midfirst-bank-peoria  (suppressed)
--   removed: https://cdn10.localdatacdn.com/az/peoria/2543131/original/OAUj56uHkv.jpg
update public.businesses set hero_image = 'https://cdn10.localdatacdn.com/az/peoria/2543131/original/OAUj56uHkv.jpg', gallery = '{}'::text[], last_updated = now()
where id = '69923fa2-5f9c-474f-9b47-b259328a39c3' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- de497665-09e6-442d-8baa-52686cae7682  ming-gee-chinese-food-restaurant-glendale  (live)
--   removed: https://cdn2.usarestaurants.info/assets/uploads/6f37b5c0eba19a83a54ef202ce3bcc08_-united-states-arizona-maricopa-county-glendale-419299-ming-gee-chinese-food-restauranthtm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/2627954935955830a371d43ddfd4e0e9_-united-states-arizona-maricopa-county-glendale-419299-ming-gee-chinese-food-restauranthtm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/69b9c5ed430ebfaa5bd6e030b9c33b60_-united-states-arizona-maricopa-county-glendale-419299-ming-gee-chinese-food-restauranthtm.jpg
update public.businesses set hero_image = 'https://cdn2.usarestaurants.info/assets/uploads/6f37b5c0eba19a83a54ef202ce3bcc08_-united-states-arizona-maricopa-county-glendale-419299-ming-gee-chinese-food-restauranthtm.jpg', gallery = array['https://cdn2.usarestaurants.info/assets/uploads/2627954935955830a371d43ddfd4e0e9_-united-states-arizona-maricopa-county-glendale-419299-ming-gee-chinese-food-restauranthtm.jpg','https://cdn2.usarestaurants.info/assets/uploads/69b9c5ed430ebfaa5bd6e030b9c33b60_-united-states-arizona-maricopa-county-glendale-419299-ming-gee-chinese-food-restauranthtm.jpg']::text[], last_updated = now()
where id = 'de497665-09e6-442d-8baa-52686cae7682' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 8327a287-e953-460e-b007-52b293776f75  miniso-mesa  (live)
--   removed: https://s.yimg.com/bj/79c6/79c6c2cbe4a18a6cac84b71c4ba94516.jpg
update public.businesses set hero_image = 'https://s.yimg.com/bj/79c6/79c6c2cbe4a18a6cac84b71c4ba94516.jpg', gallery = '{}'::text[], last_updated = now()
where id = '8327a287-e953-460e-b007-52b293776f75' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- a1de51d3-030b-4909-8330-ee8b7b848ee7  nagasaki-grill-toh-zan-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/5476085/d_toh_zan_nagasaki_grill_photo.jpg?q=69d6d1cc414a9
--   removed: https://cdn6.localdatacdn.com/images/5476085/m_toh_zan_nagasaki_grill_photo.jpg?q=69d6d1cc414a3
--   removed: https://cdn6.localdatacdn.com/images/5476085/d_toh_zan_nagasaki_grill_menu.jpg?q=69d6d1cc414ae
--   removed: https://cdn6.localdatacdn.com/images/5476085/m_toh_zan_nagasaki_grill_menu.jpg?q=69d6d1cc414b2
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/5476085/d_toh_zan_nagasaki_grill_photo.jpg?q=69d6d1cc414a9', gallery = array['https://cdn6.localdatacdn.com/images/5476085/m_toh_zan_nagasaki_grill_photo.jpg?q=69d6d1cc414a3','https://cdn6.localdatacdn.com/images/5476085/d_toh_zan_nagasaki_grill_menu.jpg?q=69d6d1cc414ae','https://cdn6.localdatacdn.com/images/5476085/m_toh_zan_nagasaki_grill_menu.jpg?q=69d6d1cc414b2']::text[], last_updated = now()
where id = 'a1de51d3-030b-4909-8330-ee8b7b848ee7' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 1871ca4d-3688-48dc-b54e-95266cd952b3  name-brand-exchange-mesa  (live)
--   removed: https://cdn10.localdatacdn.com/az/mesa/5017981/original/JVaApiE3fh.jpg
update public.businesses set hero_image = 'https://cdn10.localdatacdn.com/az/mesa/5017981/original/JVaApiE3fh.jpg', gallery = '{}'::text[], last_updated = now()
where id = '1871ca4d-3688-48dc-b54e-95266cd952b3' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- f80eba93-3c97-4711-8ba0-7960d77dc786  nan-zhou-hand-drawn-noodle-house-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/3370046/d_nan_zhou_hand_drawn_noodle_house_photo.jpg?q=69cf396d916d4
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3370046/d_nan_zhou_hand_drawn_noodle_house_photo.jpg?q=69cf396d916d4', gallery = '{}'::text[], last_updated = now()
where id = 'f80eba93-3c97-4711-8ba0-7960d77dc786' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 2a5fbebb-4628-4585-befd-7c35effacdb0  new-asia-chinese-restaurant-tucson  (live)
--   removed: https://cdn6.localdatacdn.com/images/3365458/d_new_asia_chinese_restaurant_photo.jpg?q=69cf2a5ee4710
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3365458/d_new_asia_chinese_restaurant_photo.jpg?q=69cf2a5ee4710', gallery = '{}'::text[], last_updated = now()
where id = '2a5fbebb-4628-4585-befd-7c35effacdb0' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- a7a3c5cd-7bf3-41e9-9147-6816f1698b1b  ocean-jewelers-peoria  (live)
--   removed: https://cdn9.localdatacdn.com/az/peoria/2901948/original/a53RZvdnXY.jpg
update public.businesses set hero_image = 'https://cdn9.localdatacdn.com/az/peoria/2901948/original/a53RZvdnXY.jpg', gallery = '{}'::text[], last_updated = now()
where id = 'a7a3c5cd-7bf3-41e9-9147-6816f1698b1b' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 84e53b1b-331f-4b70-bb3a-87f77af78cb6  ole-mexican-grill-tucson  (live)
--   removed: https://cdn6.localdatacdn.com/images/3365395/d_ole_mexican_grill_photo.jpg?q=69cf2a225ca08
--   removed: https://cdn6.localdatacdn.com/images/3365395/m_ole_mexican_grill_photo.jpg?q=69cf2a225ca04
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3365395/d_ole_mexican_grill_photo.jpg?q=69cf2a225ca08', gallery = array['https://cdn6.localdatacdn.com/images/3365395/m_ole_mexican_grill_photo.jpg?q=69cf2a225ca04']::text[], last_updated = now()
where id = '84e53b1b-331f-4b70-bb3a-87f77af78cb6' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- ac0f427c-b49b-4c4f-9459-e4e7d68746cd  oregano-s-pizza-bistro-mesa  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/3369267/d_oregano_s_photo.jpg?q=69cf371b9f278
--   removed: https://cdn6.localdatacdn.com/images/3369267/m_oregano_s_photo.jpg?q=69cf371b9f26d
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3369267/d_oregano_s_photo.jpg?q=69cf371b9f278', gallery = array['https://cdn6.localdatacdn.com/images/3369267/m_oregano_s_photo.jpg?q=69cf371b9f26d']::text[], last_updated = now()
where id = 'ac0f427c-b49b-4c4f-9459-e4e7d68746cd' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- adb535b5-961d-4aa6-ab35-855977e0282f  original-cuisine-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/4981092/d_original_cuisine_photo.jpg?q=69ab3eb288b17
--   removed: https://cdn6.localdatacdn.com/images/4981092/m_original_cuisine_photo.jpg?q=69ab3eb288b11
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/4981092/d_original_cuisine_photo.jpg?q=69ab3eb288b17', gallery = array['https://cdn6.localdatacdn.com/images/4981092/m_original_cuisine_photo.jpg?q=69ab3eb288b11']::text[], last_updated = now()
where id = 'adb535b5-961d-4aa6-ab35-855977e0282f' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 3973616d-ade4-4816-8398-32e42dfd2f51  panda-express-peoria  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/18261/d_panda_express_photo.jpg?q=69cbc1cf9f592
--   removed: https://cdn6.localdatacdn.com/images/18261/m_panda_express_photo.jpg?q=69cbc1cf9f58d
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/18261/d_panda_express_photo.jpg?q=69cbc1cf9f592', gallery = array['https://cdn6.localdatacdn.com/images/18261/m_panda_express_photo.jpg?q=69cbc1cf9f58d']::text[], last_updated = now()
where id = '3973616d-ade4-4816-8398-32e42dfd2f51' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 350d61d7-94d6-47f2-bce0-9364d626e8e5  paris-baguette-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/5821202/d_paris_baguette_photo.jpg?q=69d80ec7a1521
--   removed: https://cdn6.localdatacdn.com/images/5821202/m_paris_baguette_photo.jpg?q=69d80ec7a1519
--   removed: https://cdn6.localdatacdn.com/images/5821202/m_paris_baguette_menu.jpg?q=69d80ec7a151d
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/5821202/d_paris_baguette_photo.jpg?q=69d80ec7a1521', gallery = array['https://cdn6.localdatacdn.com/images/5821202/m_paris_baguette_photo.jpg?q=69d80ec7a1519','https://cdn6.localdatacdn.com/images/5821202/m_paris_baguette_menu.jpg?q=69d80ec7a151d']::text[], last_updated = now()
where id = '350d61d7-94d6-47f2-bce0-9364d626e8e5' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- a650498a-5a27-4f45-b6f1-0a4b605bdd8b  ramen-hood-chandler  (live)
--   removed: https://cdn6.localdatacdn.com/images/7283648/d_ramen_hood_photo.jpg?q=69b36694e8a5e
--   removed: https://cdn6.localdatacdn.com/images/7283648/m_ramen_hood_photo.jpg?q=69b36694e8a5a
--   removed: https://cdn6.localdatacdn.com/images/7283648/m_ramen_hood_menu.jpg?q=69b36694e8a60
--   removed: https://cdn6.localdatacdn.com/images/7283648/d_ramen_hood_menu.jpg?q=69b36694e8a63
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/7283648/d_ramen_hood_photo.jpg?q=69b36694e8a5e', gallery = array['https://cdn6.localdatacdn.com/images/7283648/m_ramen_hood_photo.jpg?q=69b36694e8a5a','https://cdn6.localdatacdn.com/images/7283648/m_ramen_hood_menu.jpg?q=69b36694e8a60','https://cdn6.localdatacdn.com/images/7283648/d_ramen_hood_menu.jpg?q=69b36694e8a63']::text[], last_updated = now()
where id = 'a650498a-5a27-4f45-b6f1-0a4b605bdd8b' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 15aa4367-dadc-4451-b461-8d1f64bda59a  roll-avenue-ice-cream-rolls-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/5581097/d_roll_avenue_photo.jpg?q=69d7529c274bc
--   removed: https://cdn6.localdatacdn.com/images/5581097/m_roll_avenue_photo.jpg?q=69d7529c274c6
--   removed: https://cdn6.localdatacdn.com/images/5581097/m_roll_avenue_menu.jpg?q=69d7529c274c1
--   removed: https://cdn6.localdatacdn.com/images/5581097/d_roll_avenue_menu.jpg?q=69d7529c274c3
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/5581097/d_roll_avenue_photo.jpg?q=69d7529c274bc', gallery = array['https://cdn6.localdatacdn.com/images/5581097/m_roll_avenue_photo.jpg?q=69d7529c274c6','https://cdn6.localdatacdn.com/images/5581097/m_roll_avenue_menu.jpg?q=69d7529c274c1','https://cdn6.localdatacdn.com/images/5581097/d_roll_avenue_menu.jpg?q=69d7529c274c3']::text[], last_updated = now()
where id = '15aa4367-dadc-4451-b461-8d1f64bda59a' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- fd931596-f4aa-438d-bac2-64696bc3fe25  saigon-jade-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/4913667/d_saigon_jade_photo.jpg?q=69df9967c2ce3
--   removed: https://cdn6.localdatacdn.com/images/4913667/m_saigon_jade_photo.jpg?q=69df9967c2cda
--   removed: https://cdn6.localdatacdn.com/images/4913667/m_saigon_jade_menu.jpg?q=69df9967c2ce0
--   removed: https://cdn6.localdatacdn.com/images/4913667/d_saigon_jade_menu.jpg?q=69df9967c2ce9
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/4913667/d_saigon_jade_photo.jpg?q=69df9967c2ce3', gallery = array['https://cdn6.localdatacdn.com/images/4913667/m_saigon_jade_photo.jpg?q=69df9967c2cda','https://cdn6.localdatacdn.com/images/4913667/m_saigon_jade_menu.jpg?q=69df9967c2ce0','https://cdn6.localdatacdn.com/images/4913667/d_saigon_jade_menu.jpg?q=69df9967c2ce9']::text[], last_updated = now()
where id = 'fd931596-f4aa-438d-bac2-64696bc3fe25' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 9bb9a445-ffb5-4d9b-9297-8650033a9cb9  saketini-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/3371179/d_saketini_photo.jpg?q=69cf3cdf1cee4
--   removed: https://cdn6.localdatacdn.com/images/3371179/m_saketini_photo.jpg?q=69cf3cdf1ceee
--   removed: https://cdn6.localdatacdn.com/images/3371179/d_saketini_menu.jpg?q=69cf3cdf1cee9
--   removed: https://cdn6.localdatacdn.com/images/3371179/m_saketini_menu.jpg?q=69cf3cdf1cef2
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3371179/d_saketini_photo.jpg?q=69cf3cdf1cee4', gallery = array['https://cdn6.localdatacdn.com/images/3371179/m_saketini_photo.jpg?q=69cf3cdf1ceee','https://cdn6.localdatacdn.com/images/3371179/d_saketini_menu.jpg?q=69cf3cdf1cee9','https://cdn6.localdatacdn.com/images/3371179/m_saketini_menu.jpg?q=69cf3cdf1cef2']::text[], last_updated = now()
where id = '9bb9a445-ffb5-4d9b-9297-8650033a9cb9' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- a73a86f5-109c-42e2-9926-cadea06afd3d  salad-and-go-chandler  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/3488797/d_salad_and_go_photo.jpg?q=69d0c60a4a890
--   removed: https://cdn6.localdatacdn.com/images/6127740/d_salad_and_go_photo.jpg?q=69baf5b613504
--   removed: https://cdn6.localdatacdn.com/images/3488797/m_salad_and_go_photo.jpg?q=69d0c60a4a886
--   removed: https://cdn6.localdatacdn.com/images/6127740/m_salad_and_go_photo.jpg?q=69baf5b6134fc
--   removed: https://cdn6.localdatacdn.com/images/3488797/m_salad_and_go_menu.jpg?q=69d0c60a4a88c
--   removed: https://cdn6.localdatacdn.com/images/3488797/d_salad_and_go_menu.jpg?q=69d0c60a4a896
--   removed: https://cdn6.localdatacdn.com/images/6127740/m_salad_and_go_menu.jpg?q=69baf5b613501
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3488797/d_salad_and_go_photo.jpg?q=69d0c60a4a890', gallery = array['https://cdn6.localdatacdn.com/images/6127740/d_salad_and_go_photo.jpg?q=69baf5b613504','https://cdn6.localdatacdn.com/images/3488797/m_salad_and_go_photo.jpg?q=69d0c60a4a886','https://cdn6.localdatacdn.com/images/6127740/m_salad_and_go_photo.jpg?q=69baf5b6134fc','https://cdn6.localdatacdn.com/images/3488797/m_salad_and_go_menu.jpg?q=69d0c60a4a88c','https://cdn6.localdatacdn.com/images/3488797/d_salad_and_go_menu.jpg?q=69d0c60a4a896','https://cdn6.localdatacdn.com/images/6127740/m_salad_and_go_menu.jpg?q=69baf5b613501']::text[], last_updated = now()
where id = 'a73a86f5-109c-42e2-9926-cadea06afd3d' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- f59d37b9-84ab-4912-84ff-b1c960e8fdc4  simon-med-mesa  (suppressed)
--   removed: https://cdn8.localdatacdn.com/az/mesa/5458209/original/aPbD6BanpS.jpg
update public.businesses set hero_image = 'https://cdn8.localdatacdn.com/az/mesa/5458209/original/aPbD6BanpS.jpg', gallery = '{}'::text[], last_updated = now()
where id = 'f59d37b9-84ab-4912-84ff-b1c960e8fdc4' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 3588cd6b-814d-49ac-b898-87df05a63cbe  singing-pandas-asian-restaurant-bar-chandler  (live)
--   removed: https://cdn6.localdatacdn.com/images/3365975/d_singing_pandas_asian_restaurant_bar_photo.jpg?q=69cf2c1a801eb
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3365975/d_singing_pandas_asian_restaurant_bar_photo.jpg?q=69cf2c1a801eb', gallery = '{}'::text[], last_updated = now()
where id = '3588cd6b-814d-49ac-b898-87df05a63cbe' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 75ae4e50-b7f5-4ba2-90c7-a594b0802ebe  sizzling-and-ramen-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/7446605/d_sizzling_house_photo.jpg?q=69b3dc4d3ddac
--   removed: https://cdn6.localdatacdn.com/images/7446605/m_sizzling_house_photo.jpg?q=69b3dc4d3dda2
--   removed: https://cdn6.localdatacdn.com/images/7446605/m_sizzling_house_menu.jpg?q=69b3dc4d3dda8
--   removed: https://cdn6.localdatacdn.com/images/7446605/d_sizzling_house_menu.jpg?q=69b3dc4d3ddb1
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/7446605/d_sizzling_house_photo.jpg?q=69b3dc4d3ddac', gallery = array['https://cdn6.localdatacdn.com/images/7446605/m_sizzling_house_photo.jpg?q=69b3dc4d3dda2','https://cdn6.localdatacdn.com/images/7446605/m_sizzling_house_menu.jpg?q=69b3dc4d3dda8','https://cdn6.localdatacdn.com/images/7446605/d_sizzling_house_menu.jpg?q=69b3dc4d3ddb1']::text[], last_updated = now()
where id = '75ae4e50-b7f5-4ba2-90c7-a594b0802ebe' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 03f55213-419f-404f-a583-1667e422e462  snowtime-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/7984505/d_snowtime_photo.jpg?q=69b5b9ba3f937
--   removed: https://cdn6.localdatacdn.com/images/7984505/m_snowtime_photo.jpg?q=69b5b9ba3f927
--   removed: https://cdn6.localdatacdn.com/images/7984505/m_snowtime_menu.jpg?q=69b5b9ba3f92e
--   removed: https://cdn6.localdatacdn.com/images/7984505/d_snowtime_menu.jpg?q=69b5b9ba3f933
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/7984505/d_snowtime_photo.jpg?q=69b5b9ba3f937', gallery = array['https://cdn6.localdatacdn.com/images/7984505/m_snowtime_photo.jpg?q=69b5b9ba3f927','https://cdn6.localdatacdn.com/images/7984505/m_snowtime_menu.jpg?q=69b5b9ba3f92e','https://cdn6.localdatacdn.com/images/7984505/d_snowtime_menu.jpg?q=69b5b9ba3f933']::text[], last_updated = now()
where id = '03f55213-419f-404f-a583-1667e422e462' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 7e987d09-08ae-4d80-84a3-d17dd23cb04a  snowy-village-mesa  (live)
--   removed: https://s.yimg.com/bj/486e/486e8bb9d7bfe0db9cd39c175ad668f5.jpg
update public.businesses set hero_image = 'https://s.yimg.com/bj/486e/486e8bb9d7bfe0db9cd39c175ad668f5.jpg', gallery = '{}'::text[], last_updated = now()
where id = '7e987d09-08ae-4d80-84a3-d17dd23cb04a' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 2eda3dd3-2fa2-43bb-8bc8-78cb980e58be  somi-somi-glendale  (planned)
--   removed: https://cdn6.localdatacdn.com/images/6192182/d_somisomi_glendale_photo.jpg?q=686c104e7d04c
--   removed: https://cdn6.localdatacdn.com/images/6192182/m_somisomi_glendale_photo.jpg?q=686c104e7d047
--   removed: https://cdn6.localdatacdn.com/images/6192182/d_somisomi_glendale_menu.jpg?q=686c104e7d04f
--   removed: https://cdn6.localdatacdn.com/images/6192182/m_somisomi_glendale_menu.jpg?q=686c104e7d052
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/6192182/d_somisomi_glendale_photo.jpg?q=686c104e7d04c', gallery = array['https://cdn6.localdatacdn.com/images/6192182/m_somisomi_glendale_photo.jpg?q=686c104e7d047','https://cdn6.localdatacdn.com/images/6192182/d_somisomi_glendale_menu.jpg?q=686c104e7d04f','https://cdn6.localdatacdn.com/images/6192182/m_somisomi_glendale_menu.jpg?q=686c104e7d052']::text[], last_updated = now()
where id = '2eda3dd3-2fa2-43bb-8bc8-78cb980e58be' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 94c988d1-15a2-4e74-aa97-79241477dcc9  somisomi-chandler  (live)
--   removed: https://cdn6.localdatacdn.com/images/6807285/d_somisomi_photo.jpg?q=69b20f4230fd4
--   removed: https://cdn6.localdatacdn.com/images/6807285/m_somisomi_photo.jpg?q=69b20f4230fcd
--   removed: https://cdn6.localdatacdn.com/images/6807285/m_somisomi_menu.jpg?q=69b20f4230fd9
--   removed: https://cdn6.localdatacdn.com/images/6807285/d_somisomi_menu.jpg?q=69b20f4230fde
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/6807285/d_somisomi_photo.jpg?q=69b20f4230fd4', gallery = array['https://cdn6.localdatacdn.com/images/6807285/m_somisomi_photo.jpg?q=69b20f4230fcd','https://cdn6.localdatacdn.com/images/6807285/m_somisomi_menu.jpg?q=69b20f4230fd9','https://cdn6.localdatacdn.com/images/6807285/d_somisomi_menu.jpg?q=69b20f4230fde']::text[], last_updated = now()
where id = '94c988d1-15a2-4e74-aa97-79241477dcc9' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 59eaace0-3b7d-45fa-b0cd-b0c8e756b4f4  steven-crazy-nails-peoria  (live)
--   removed: https://cdn6.localdatacdn.com/images/3898359/m_steven_crazy_nails_photo.jpg?q=69c0b73f58aeb
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3898359/m_steven_crazy_nails_photo.jpg?q=69c0b73f58aeb', gallery = '{}'::text[], last_updated = now()
where id = '59eaace0-3b7d-45fa-b0cd-b0c8e756b4f4' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 9547bd3b-432a-4445-ad50-b0e47a01efec  subway-chandler  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/15428/d_subway_photo.jpg?q=69cbbe7f52c8a
--   removed: https://cdn6.localdatacdn.com/images/15428/m_subway_photo.jpg?q=69cbbe7f52c85
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/15428/d_subway_photo.jpg?q=69cbbe7f52c8a', gallery = array['https://cdn6.localdatacdn.com/images/15428/m_subway_photo.jpg?q=69cbbe7f52c85']::text[], last_updated = now()
where id = '9547bd3b-432a-4445-ad50-b0e47a01efec' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- b43e3183-c421-4975-a511-b3d85968e331  subway-peoria  (suppressed)
--   removed: https://cdn6.localdatacdn.com/images/18254/d_subway_photo.jpg?q=69cbc1ce58653
--   removed: https://cdn6.localdatacdn.com/images/18249/d_subway_photo.jpg?q=69cbc1c29c5f3
--   removed: https://cdn6.localdatacdn.com/images/18254/m_subway_photo.jpg?q=69cbc1ce5864d
--   removed: https://cdn6.localdatacdn.com/images/18249/m_subway_photo.jpg?q=69cbc1c29c5f8
--   removed: https://cdn6.localdatacdn.com/images/18249/m_subway_menu.jpg?q=69cbc1c29c5fe
--   removed: https://cdn6.localdatacdn.com/images/18249/d_subway_menu.jpg?q=69cbc1c29c603
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/18254/d_subway_photo.jpg?q=69cbc1ce58653', gallery = array['https://cdn6.localdatacdn.com/images/18249/d_subway_photo.jpg?q=69cbc1c29c5f3','https://cdn6.localdatacdn.com/images/18254/m_subway_photo.jpg?q=69cbc1ce5864d','https://cdn6.localdatacdn.com/images/18249/m_subway_photo.jpg?q=69cbc1c29c5f8','https://cdn6.localdatacdn.com/images/18249/m_subway_menu.jpg?q=69cbc1c29c5fe','https://cdn6.localdatacdn.com/images/18249/d_subway_menu.jpg?q=69cbc1c29c603']::text[], last_updated = now()
where id = 'b43e3183-c421-4975-a511-b3d85968e331' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- ec83dd43-0bf6-40d3-b7eb-cf7c5901afa6  taco-bell-mesa  (suppressed)
--   removed: https://cdn2.usarestaurants.info/assets/uploads/8e91e8ca4f7869ea3476a98ff3609773_-united-states-arizona-maricopa-county-mesa-467741-taco-bellhtm.jpg
update public.businesses set hero_image = 'https://cdn2.usarestaurants.info/assets/uploads/8e91e8ca4f7869ea3476a98ff3609773_-united-states-arizona-maricopa-county-mesa-467741-taco-bellhtm.jpg', gallery = '{}'::text[], last_updated = now()
where id = 'ec83dd43-0bf6-40d3-b7eb-cf7c5901afa6' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- dd77e186-4743-4fc3-bc18-e6c71eb8d9c4  tara-thai-2go-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/5563414/d_tara_thai_2go_photo.jpg?q=69d719ca9eacb
--   removed: https://cdn6.localdatacdn.com/images/5563414/m_tara_thai_2go_photo.jpg?q=69d719ca9eac6
--   removed: https://cdn6.localdatacdn.com/images/5563414/d_tara_thai_2go_menu.jpg?q=69d719ca9eacf
--   removed: https://cdn6.localdatacdn.com/images/5563414/m_tara_thai_2go_menu.jpg?q=69d719ca9ead2
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/5563414/d_tara_thai_2go_photo.jpg?q=69d719ca9eacb', gallery = array['https://cdn6.localdatacdn.com/images/5563414/m_tara_thai_2go_photo.jpg?q=69d719ca9eac6','https://cdn6.localdatacdn.com/images/5563414/d_tara_thai_2go_menu.jpg?q=69d719ca9eacf','https://cdn6.localdatacdn.com/images/5563414/m_tara_thai_2go_menu.jpg?q=69d719ca9ead2']::text[], last_updated = now()
where id = 'dd77e186-4743-4fc3-bc18-e6c71eb8d9c4' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 06666088-d005-4281-8021-07b1f35bbac4  target-mesa  (suppressed)
--   removed: https://cdn10.localdatacdn.com/az/mesa/14984/original/uPs3sJuhn4.jpeg
update public.businesses set hero_image = 'https://cdn10.localdatacdn.com/az/mesa/14984/original/uPs3sJuhn4.jpeg', gallery = '{}'::text[], last_updated = now()
where id = '06666088-d005-4281-8021-07b1f35bbac4' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 76037012-6d06-4d9d-8b7e-a50961388559  tea-snow-lounge-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/4970734/d_tea_snow_boba_coffee_photo.jpg?q=69ab1c5c5dbb3
--   removed: https://cdn6.localdatacdn.com/images/4970734/m_tea_snow_boba_coffee_photo.jpg?q=69ab1c5c5dbaa
--   removed: https://cdn6.localdatacdn.com/images/4970734/m_tea_snow_boba_coffee_menu.jpg?q=69ab1c5c5dbaf
--   removed: https://cdn6.localdatacdn.com/images/4970734/d_tea_snow_boba_coffee_menu.jpg?q=69ab1c5c5dbb7
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/4970734/d_tea_snow_boba_coffee_photo.jpg?q=69ab1c5c5dbb3', gallery = array['https://cdn6.localdatacdn.com/images/4970734/m_tea_snow_boba_coffee_photo.jpg?q=69ab1c5c5dbaa','https://cdn6.localdatacdn.com/images/4970734/m_tea_snow_boba_coffee_menu.jpg?q=69ab1c5c5dbaf','https://cdn6.localdatacdn.com/images/4970734/d_tea_snow_boba_coffee_menu.jpg?q=69ab1c5c5dbb7']::text[], last_updated = now()
where id = '76037012-6d06-4d9d-8b7e-a50961388559' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 442162f4-e159-4948-84d4-8f3560ccde03  teazers-hair-salon-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/3897073/m_teazers_hair_salon_photo.jpg?q=66928709f13f0
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3897073/m_teazers_hair_salon_photo.jpg?q=66928709f13f0', gallery = '{}'::text[], last_updated = now()
where id = '442162f4-e159-4948-84d4-8f3560ccde03' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- a1f559c0-1891-4672-8ecf-bf151cbdb921  teso-life-chandler  (live)
--   removed: https://www.azcentral.com/gcdn/authoring/authoring-images/2024/01/05/PPHX/72124551007-teso-life-257.jpg?crop=2997,1686,x1,y313&width=2997&height=1686&format=pjpg&auto=webp
--   removed: https://www.azcentral.com/gcdn/authoring/authoring-images/2024/01/05/PPHX/72124551007-teso-life-257.jpg?crop=2997,1686,x1,y313&width=1600&height=800&format=pjpg&auto=webp
--   removed: https://www.azcentral.com/gcdn/authoring/authoring-images/2024/01/05/PPHX/72124541007-teso-life-267.jpg?crop=2997,1686,x1,y313&width=660&height=372&format=pjpg&auto=webp
update public.businesses set hero_image = 'https://www.azcentral.com/gcdn/authoring/authoring-images/2024/01/05/PPHX/72124551007-teso-life-257.jpg?crop=2997,1686,x1,y313&width=2997&height=1686&format=pjpg&auto=webp', gallery = array['https://www.azcentral.com/gcdn/authoring/authoring-images/2024/01/05/PPHX/72124551007-teso-life-257.jpg?crop=2997,1686,x1,y313&width=1600&height=800&format=pjpg&auto=webp','https://www.azcentral.com/gcdn/authoring/authoring-images/2024/01/05/PPHX/72124541007-teso-life-267.jpg?crop=2997,1686,x1,y313&width=660&height=372&format=pjpg&auto=webp']::text[], last_updated = now()
where id = 'a1f559c0-1891-4672-8ecf-bf151cbdb921' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 91489059-189b-4e3b-83eb-47e2f8e9f596  teso-life-glendale  (planned)
--   removed: https://www.azcentral.com/gcdn/authoring/authoring-images/2024/01/05/PPHX/72124551007-teso-life-257.jpg?crop=2997,1686,x1,y313&width=2997&height=1686&format=pjpg&auto=webp
--   removed: https://www.azcentral.com/gcdn/authoring/authoring-images/2024/01/05/PPHX/72124551007-teso-life-257.jpg?crop=2997,1686,x1,y313&width=1600&height=800&format=pjpg&auto=webp
--   removed: https://www.azcentral.com/gcdn/authoring/authoring-images/2024/01/05/PPHX/72124541007-teso-life-267.jpg?crop=2997,1686,x1,y313&width=660&height=372&format=pjpg&auto=webp
--   removed: https://www.azcentral.com/gciaf/prod/p?a=pageview&p=PPHX-TEALIUM-TANGENT&m=web&k=f14ebdd6-0569-4c64-af73-99937bc06379&s=noscript
update public.businesses set hero_image = 'https://www.azcentral.com/gcdn/authoring/authoring-images/2024/01/05/PPHX/72124551007-teso-life-257.jpg?crop=2997,1686,x1,y313&width=2997&height=1686&format=pjpg&auto=webp', gallery = array['https://www.azcentral.com/gcdn/authoring/authoring-images/2024/01/05/PPHX/72124551007-teso-life-257.jpg?crop=2997,1686,x1,y313&width=1600&height=800&format=pjpg&auto=webp','https://www.azcentral.com/gcdn/authoring/authoring-images/2024/01/05/PPHX/72124541007-teso-life-267.jpg?crop=2997,1686,x1,y313&width=660&height=372&format=pjpg&auto=webp','https://www.azcentral.com/gciaf/prod/p?a=pageview&p=PPHX-TEALIUM-TANGENT&m=web&k=f14ebdd6-0569-4c64-af73-99937bc06379&s=noscript']::text[], last_updated = now()
where id = '91489059-189b-4e3b-83eb-47e2f8e9f596' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 05541c50-b843-40d9-ad0a-e366903732b4  thai-foot-massage-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/6830676/m_thai_foot_massage_photo.jpg?q=69abd66542e23
--   removed: https://cdn6.localdatacdn.com/images/3544331/d_lemongrass_grill_thai_restaurant_and_bar_photo.jpg?q=69e0fb1789b9d
--   removed: https://cdn6.localdatacdn.com/images/3544331/m_lemongrass_grill_thai_restaurant_and_bar_photo.jpg?q=69e0fb1789b95
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/6830676/m_thai_foot_massage_photo.jpg?q=69abd66542e23', gallery = array['https://cdn6.localdatacdn.com/images/3544331/d_lemongrass_grill_thai_restaurant_and_bar_photo.jpg?q=69e0fb1789b9d','https://cdn6.localdatacdn.com/images/3544331/m_lemongrass_grill_thai_restaurant_and_bar_photo.jpg?q=69e0fb1789b95']::text[], last_updated = now()
where id = '05541c50-b843-40d9-ad0a-e366903732b4' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- df1afbd9-82d5-4b52-a2ba-d04e4fc5df1d  thai-spices-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/4918611/d_thai_spices_photo.jpg?q=69d52725c767c
--   removed: https://cdn6.localdatacdn.com/images/4918611/m_thai_spices_photo.jpg?q=69d52725c7675
--   removed: https://cdn6.localdatacdn.com/images/4918376/d_thai_by_thai_photo.jpg?q=69d52651ea805
--   removed: https://cdn6.localdatacdn.com/images/4918376/m_thai_by_thai_photo.jpg?q=69d52651ea7fb
--   removed: https://cdn6.localdatacdn.com/images/4918611/m_thai_spices_menu.jpg?q=69d52725c7679
--   removed: https://cdn6.localdatacdn.com/images/4918611/d_thai_spices_menu.jpg?q=69d52725c7680
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/4918611/d_thai_spices_photo.jpg?q=69d52725c767c', gallery = array['https://cdn6.localdatacdn.com/images/4918611/m_thai_spices_photo.jpg?q=69d52725c7675','https://cdn6.localdatacdn.com/images/4918376/d_thai_by_thai_photo.jpg?q=69d52651ea805','https://cdn6.localdatacdn.com/images/4918376/m_thai_by_thai_photo.jpg?q=69d52651ea7fb','https://cdn6.localdatacdn.com/images/4918611/m_thai_spices_menu.jpg?q=69d52725c7679','https://cdn6.localdatacdn.com/images/4918611/d_thai_spices_menu.jpg?q=69d52725c7680']::text[], last_updated = now()
where id = 'df1afbd9-82d5-4b52-a2ba-d04e4fc5df1d' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 6d1537f3-ee9e-4e2e-affa-daea944dce4b  the-hungry-monk-chandler  (live)
--   removed: https://cdn6.localdatacdn.com/images/3370983/d_the_hungry_monk_photo.jpg?q=69db85c3a2780
--   removed: https://cdn6.localdatacdn.com/images/3370983/m_the_hungry_monk_photo.jpg?q=69db85c3a278a
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3370983/d_the_hungry_monk_photo.jpg?q=69db85c3a2780', gallery = array['https://cdn6.localdatacdn.com/images/3370983/m_the_hungry_monk_photo.jpg?q=69db85c3a278a']::text[], last_updated = now()
where id = '6d1537f3-ee9e-4e2e-affa-daea944dce4b' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 088b3e00-12b8-4c2b-a183-b1e4a369b7e4  the-jerky-king-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/8598038/d_coconut_jelly_king_mesa_arizona_photo.jpg?q=69b6186ab80a3
--   removed: https://cdn6.localdatacdn.com/images/8598038/m_coconut_jelly_king_mesa_arizona_photo.jpg?q=69b6186ab809d
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/8598038/d_coconut_jelly_king_mesa_arizona_photo.jpg?q=69b6186ab80a3', gallery = array['https://cdn6.localdatacdn.com/images/8598038/m_coconut_jelly_king_mesa_arizona_photo.jpg?q=69b6186ab809d']::text[], last_updated = now()
where id = '088b3e00-12b8-4c2b-a183-b1e4a369b7e4' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 7200ac21-880d-4bd6-8aab-17fbca0d1c3b  the-stone-kroean-tofu-house-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/6187620/d_the_stone_korean_tofu_house_photo.jpg?q=69cd18ac07a39
--   removed: https://cdn6.localdatacdn.com/images/6187620/m_the_stone_korean_tofu_house_photo.jpg?q=69cd18ac07a34
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/6187620/d_the_stone_korean_tofu_house_photo.jpg?q=69cd18ac07a39', gallery = array['https://cdn6.localdatacdn.com/images/6187620/m_the_stone_korean_tofu_house_photo.jpg?q=69cd18ac07a34']::text[], last_updated = now()
where id = '7200ac21-880d-4bd6-8aab-17fbca0d1c3b' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 238aca65-00a6-4436-bc62-29835ce7bd21  the-street-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/3369908/d_the_street_photo.jpg?q=69c46ae22cad8
--   removed: https://cdn6.localdatacdn.com/images/3369908/m_the_street_photo.jpg?q=69c46ae22cae1
--   removed: https://cdn6.localdatacdn.com/images/3369908/d_the_street_menu.jpg?q=69c46ae22cadd
--   removed: https://cdn6.localdatacdn.com/images/3369908/m_the_street_menu.jpg?q=69c46ae22cae5
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3369908/d_the_street_photo.jpg?q=69c46ae22cad8', gallery = array['https://cdn6.localdatacdn.com/images/3369908/m_the_street_photo.jpg?q=69c46ae22cae1','https://cdn6.localdatacdn.com/images/3369908/d_the_street_menu.jpg?q=69c46ae22cadd','https://cdn6.localdatacdn.com/images/3369908/m_the_street_menu.jpg?q=69c46ae22cae5']::text[], last_updated = now()
where id = '238aca65-00a6-4436-bc62-29835ce7bd21' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 92241ba1-de82-47a3-9c88-bc77a13c3dc5  the-ups-store-chandler  (suppressed)
--   removed: https://cdn10.localdatacdn.com/az/chandler/985015/original/YYcZxbZQfM.jpg
update public.businesses set hero_image = 'https://cdn10.localdatacdn.com/az/chandler/985015/original/YYcZxbZQfM.jpg', gallery = '{}'::text[], last_updated = now()
where id = '92241ba1-de82-47a3-9c88-bc77a13c3dc5' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 305813d5-4d9d-4dfc-974a-eec08f68c1ac  tipsy-chicken-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/7451756/d_tipsy_chicken_photo.jpg?q=69b3e7d1b6c38
--   removed: https://cdn6.localdatacdn.com/images/7451756/m_tipsy_chicken_photo.jpg?q=69b3e7d1b6c2b
--   removed: https://cdn6.localdatacdn.com/images/7451756/m_tipsy_chicken_menu.jpg?q=69b3e7d1b6c32
--   removed: https://cdn6.localdatacdn.com/images/7451756/d_tipsy_chicken_menu.jpg?q=69b3e7d1b6c3e
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/7451756/d_tipsy_chicken_photo.jpg?q=69b3e7d1b6c38', gallery = array['https://cdn6.localdatacdn.com/images/7451756/m_tipsy_chicken_photo.jpg?q=69b3e7d1b6c2b','https://cdn6.localdatacdn.com/images/7451756/m_tipsy_chicken_menu.jpg?q=69b3e7d1b6c32','https://cdn6.localdatacdn.com/images/7451756/d_tipsy_chicken_menu.jpg?q=69b3e7d1b6c3e']::text[], last_updated = now()
where id = '305813d5-4d9d-4dfc-974a-eec08f68c1ac' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 9b53d4e5-302b-4eaa-9fdf-f85a74f8b087  tokyo-shokudo-glendale  (planned)
--   removed: https://cdn6.localdatacdn.com/images/4920220/d_tokyo_lobby_photo.jpg?q=69df6734bc00b
--   removed: https://cdn6.localdatacdn.com/images/4920220/m_tokyo_lobby_photo.jpg?q=69df6734bc001
--   removed: https://cdn6.localdatacdn.com/images/4920220/m_tokyo_lobby_menu.jpg?q=69df6734bc007
--   removed: https://cdn6.localdatacdn.com/images/4920220/d_tokyo_lobby_menu.jpg?q=69df6734bc00f
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/4920220/d_tokyo_lobby_photo.jpg?q=69df6734bc00b', gallery = array['https://cdn6.localdatacdn.com/images/4920220/m_tokyo_lobby_photo.jpg?q=69df6734bc001','https://cdn6.localdatacdn.com/images/4920220/m_tokyo_lobby_menu.jpg?q=69df6734bc007','https://cdn6.localdatacdn.com/images/4920220/d_tokyo_lobby_menu.jpg?q=69df6734bc00f']::text[], last_updated = now()
where id = '9b53d4e5-302b-4eaa-9fdf-f85a74f8b087' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- b975301d-9513-4aa6-b9e3-4932c15afb10  two-hands-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/6038973/d_two_hands_corn_dogs_photo.jpg?q=69c2566560e8f
--   removed: https://cdn6.localdatacdn.com/images/6038973/m_two_hands_corn_dogs_photo.jpg?q=69c2566560e99
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/6038973/d_two_hands_corn_dogs_photo.jpg?q=69c2566560e8f', gallery = array['https://cdn6.localdatacdn.com/images/6038973/m_two_hands_corn_dogs_photo.jpg?q=69c2566560e99']::text[], last_updated = now()
where id = 'b975301d-9513-4aa6-b9e3-4932c15afb10' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 801d2049-be62-4e6d-8430-6aa4a78c1841  unphogettable-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/4920928/d_unphogettable_photo.jpg?q=69d52fce510c3
--   removed: https://cdn6.localdatacdn.com/images/4920928/m_unphogettable_photo.jpg?q=69d52fce510b7
--   removed: https://cdn6.localdatacdn.com/images/4920928/m_unphogettable_menu.jpg?q=69d52fce510bf
--   removed: https://cdn6.localdatacdn.com/images/4920928/d_unphogettable_menu.jpg?q=69d52fce510c8
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/4920928/d_unphogettable_photo.jpg?q=69d52fce510c3', gallery = array['https://cdn6.localdatacdn.com/images/4920928/m_unphogettable_photo.jpg?q=69d52fce510b7','https://cdn6.localdatacdn.com/images/4920928/m_unphogettable_menu.jpg?q=69d52fce510bf','https://cdn6.localdatacdn.com/images/4920928/d_unphogettable_menu.jpg?q=69d52fce510c8']::text[], last_updated = now()
where id = '801d2049-be62-4e6d-8430-6aa4a78c1841' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 65c999c8-0b27-4856-8784-6e55cd3baaec  walgreens-chandler  (suppressed)
--   removed: https://cdn10.localdatacdn.com/az/chandler/15340/original/7WcNMuJVPT.jpeg
update public.businesses set hero_image = 'https://cdn10.localdatacdn.com/az/chandler/15340/original/7WcNMuJVPT.jpeg', gallery = '{}'::text[], last_updated = now()
where id = '65c999c8-0b27-4856-8784-6e55cd3baaec' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- d5627730-9fa4-4532-a9d7-4f042fde0d6a  walgreens-chandler-2  (suppressed)
--   removed: https://cdn10.localdatacdn.com/az/chandler/15340/original/7WcNMuJVPT.jpeg
update public.businesses set hero_image = 'https://cdn10.localdatacdn.com/az/chandler/15340/original/7WcNMuJVPT.jpeg', gallery = '{}'::text[], last_updated = now()
where id = 'd5627730-9fa4-4532-a9d7-4f042fde0d6a' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- bba95893-ca83-4f4d-9e18-55858412cf0d  walgreens-tucson  (suppressed)
--   removed: https://cdn10.localdatacdn.com/az/tucson/3220735/original/gXHvKaYH1f.jpeg
update public.businesses set hero_image = 'https://cdn10.localdatacdn.com/az/tucson/3220735/original/gXHvKaYH1f.jpeg', gallery = '{}'::text[], last_updated = now()
where id = 'bba95893-ca83-4f4d-9e18-55858412cf0d' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 9e5c4105-34ed-499e-929b-ddb4905bc03e  wholly-grill-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/4921738/d_wholly_grill_photo.jpg?q=69d532494da45
--   removed: https://cdn6.localdatacdn.com/images/4921738/m_wholly_grill_photo.jpg?q=69d532494da3a
--   removed: https://cdn6.localdatacdn.com/images/4921738/m_wholly_grill_menu.jpg?q=69d532494da41
--   removed: https://cdn6.localdatacdn.com/images/4921738/d_wholly_grill_menu.jpg?q=69d532494da4a
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/4921738/d_wholly_grill_photo.jpg?q=69d532494da45', gallery = array['https://cdn6.localdatacdn.com/images/4921738/m_wholly_grill_photo.jpg?q=69d532494da3a','https://cdn6.localdatacdn.com/images/4921738/m_wholly_grill_menu.jpg?q=69d532494da41','https://cdn6.localdatacdn.com/images/4921738/d_wholly_grill_menu.jpg?q=69d532494da4a']::text[], last_updated = now()
where id = '9e5c4105-34ed-499e-929b-ddb4905bc03e' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- f51fd4b8-967e-4d82-9295-cef57d456eef  wong-s-chinese-dining-phoenix  (live)
--   removed: https://cdn6.localdatacdn.com/images/3366042/d_wong_s_chinese_dining_photo.jpg?q=69cf2c556abf5
--   removed: https://cdn6.localdatacdn.com/images/3366042/d_wong_s_chinese_dining_menu.jpg?q=69cf2c556abfa
--   removed: https://cdn6.localdatacdn.com/images/3366042/m_wong_s_chinese_dining_menu.jpg?q=69cf2c556abfc
--   removed: https://cdn6.localdatacdn.com/images/3366042/m_wong_s_chinese_dining_photo.jpg?q=69cf2c556abef
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3366042/d_wong_s_chinese_dining_photo.jpg?q=69cf2c556abf5', gallery = array['https://cdn6.localdatacdn.com/images/3366042/d_wong_s_chinese_dining_menu.jpg?q=69cf2c556abfa','https://cdn6.localdatacdn.com/images/3366042/m_wong_s_chinese_dining_menu.jpg?q=69cf2c556abfc','https://cdn6.localdatacdn.com/images/3366042/m_wong_s_chinese_dining_photo.jpg?q=69cf2c556abef']::text[], last_updated = now()
where id = 'f51fd4b8-967e-4d82-9295-cef57d456eef' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- fab9c1e1-e9fe-40bd-81e7-ab0e71bd0316  xian-fusing-cafe-mesa  (live)
--   removed: https://cdn2.usarestaurants.info/assets/tumbnails/284b22ea629426e2ea66f44554dda53d_-united-states-arizona-maricopa-county-mesa-440880-xian-fusing-cafehtm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/284b22ea629426e2ea66f44554dda53d_-united-states-arizona-maricopa-county-mesa-440880-xian-fusing-cafehtm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/c3a5082c86a4fdf44925ff071b0f0614_-united-states-arizona-maricopa-county-mesa-440880-xian-fusing-cafehtm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/e660ae2168e61d464409b1880b2c0ddb_-united-states-arizona-maricopa-county-mesa-440880-xian-fusing-cafehtm.jpg
--   removed: https://cdn2.usarestaurants.info/assets/uploads/dce9402b6e70fd213d65faab51395d8b_-united-states-arizona-maricopa-county-mesa-440880-xian-fusing-cafehtm.jpg
update public.businesses set hero_image = 'https://cdn2.usarestaurants.info/assets/tumbnails/284b22ea629426e2ea66f44554dda53d_-united-states-arizona-maricopa-county-mesa-440880-xian-fusing-cafehtm.jpg', gallery = array['https://cdn2.usarestaurants.info/assets/uploads/284b22ea629426e2ea66f44554dda53d_-united-states-arizona-maricopa-county-mesa-440880-xian-fusing-cafehtm.jpg','https://cdn2.usarestaurants.info/assets/uploads/c3a5082c86a4fdf44925ff071b0f0614_-united-states-arizona-maricopa-county-mesa-440880-xian-fusing-cafehtm.jpg','https://cdn2.usarestaurants.info/assets/uploads/e660ae2168e61d464409b1880b2c0ddb_-united-states-arizona-maricopa-county-mesa-440880-xian-fusing-cafehtm.jpg','https://cdn2.usarestaurants.info/assets/uploads/dce9402b6e70fd213d65faab51395d8b_-united-states-arizona-maricopa-county-mesa-440880-xian-fusing-cafehtm.jpg']::text[], last_updated = now()
where id = 'fab9c1e1-e9fe-40bd-81e7-ab0e71bd0316' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- ca941758-d1c9-4f4e-a554-0fecf6403a2a  yin-s-chinese-restaurant-phoenix  (live)
--   removed: https://cdn6.localdatacdn.com/images/3367443/d_yin_s_chinese_restaurant_photo.jpg?q=69cf3116d69e3
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/3367443/d_yin_s_chinese_restaurant_photo.jpg?q=69cf3116d69e3', gallery = '{}'::text[], last_updated = now()
where id = 'ca941758-d1c9-4f4e-a554-0fecf6403a2a' and hero_image is not distinct from NULL and gallery = '{}'::text[];

-- 3a7ba71f-c854-49a3-bc56-b4bdfe2fbeb1  yz-s-ktv-karaoke-cafe-mesa  (live)
--   removed: https://cdn6.localdatacdn.com/images/6830589/d_yz_karaoke_cafe_photo.jpg?q=69b21edf3993a
--   removed: https://cdn6.localdatacdn.com/images/6830589/m_yz_karaoke_cafe_photo.jpg?q=69b21edf39935
--   removed: https://cdn6.localdatacdn.com/images/6830589/d_yz_karaoke_cafe_menu.jpg?q=69b21edf39940
--   removed: https://cdn6.localdatacdn.com/images/6830589/m_yz_karaoke_cafe_menu.jpg?q=69b21edf39942
update public.businesses set hero_image = 'https://cdn6.localdatacdn.com/images/6830589/d_yz_karaoke_cafe_photo.jpg?q=69b21edf3993a', gallery = array['https://cdn6.localdatacdn.com/images/6830589/m_yz_karaoke_cafe_photo.jpg?q=69b21edf39935','https://cdn6.localdatacdn.com/images/6830589/d_yz_karaoke_cafe_menu.jpg?q=69b21edf39940','https://cdn6.localdatacdn.com/images/6830589/m_yz_karaoke_cafe_menu.jpg?q=69b21edf39942']::text[], last_updated = now()
where id = '3a7ba71f-c854-49a3-bc56-b4bdfe2fbeb1' and hero_image is not distinct from NULL and gallery = '{}'::text[];

commit;
