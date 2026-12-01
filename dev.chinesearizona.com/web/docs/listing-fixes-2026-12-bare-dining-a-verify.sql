-- Verify batch A after applying parts 1-5 (issue #597). Read-only.
-- Expected result: one row, listings = 20, all_fields_match = 20, mismatched = '' (empty).
-- A NULL expected md5 means that field is not changed by this batch and is not checked.
with expected(slug, name_en, address, phone, short_en, short_zh, desc_en, desc_zh) as (values
  ('bun-bo-hue-mesa', NULL, NULL, NULL, 'e3477dd96f30425d54f418d4e7b81e85', '8077f58eb8d015e09ba1ff0d248b8b03', 'c95997c6be65323ddc61283fb90f8fc1', '4e8542614564076671a2ce77909aaa8d'),
  ('coconut-jelly-king-mesa', NULL, NULL, NULL, 'dbc56c568941662ccb7d03a224689df3', '3561357f6d8e5bf585a6c7c563e4bf37', '572942eeec1ed997a2cc7283d85daf04', '0b19424671ea134194813d1c8b0cf81d'),
  ('com-tam-thuan-kieu-mesa', NULL, NULL, NULL, '8af8ffdbd22880a8b1510243964cfb7a', 'e05a8666eed26908b12bfc3f7c6ddb3b', '199a8edeeb0f07f9f9f97d8d7ddf2b24', 'b92519e5c43beb263c081714df1b97d3'),
  ('haidilao-mesa', NULL, NULL, NULL, '7aaf743b001e4bd396d84f245fc6a5ff', '00d8a00afec03c17652fdcbcc0c756cc', 'd1a21f5e05c9d1545d8fb3b8452ce3ca', 'f8249d7aa58948603b9ca19ebe239e60'),
  ('hong-kong-cafe-mesa', NULL, NULL, NULL, '40661f426a52b984b2e3033d3d48d101', '0b3fa75440ca24393784cdbed4852d3d', 'a5750e72c3e8e967b0331faaf950434f', '6d1786406e92442b856afcf9c7a47948'),
  ('meet-fresh-mesa', NULL, NULL, NULL, '69ef4fa7b0a0b297e36c9045ede3e6b1', '952af9be99459b84c0ca3847cc737027', '6c60e27783efd6534740132279adbdd7', '30a2a23483ab93f5c9e5efcf9677c814'),
  ('mekong-supermarket-mesa', NULL, NULL, NULL, '0f4a920df8a3e8bba4199cc3ef442a68', 'a289855e3236f66d8992abc9e4a02ca2', 'd1cdc517f17cec644b6cd71bd40ed383', 'c2855150e9efa0d25dfd6789f90ee522'),
  ('mekong-vietnamese-sandwiches-mesa', NULL, NULL, NULL, '1a31deee504fd31b121d28df008ba6b8', 'd9a0e661220ffbb83cfab6def11238c2', '178cb9559a60bac2450db79f3d1d9668', '9fd4e4da3db13b11ea928eb8334d39ed'),
  ('roll-avenue-ice-cream-rolls-mesa', NULL, NULL, NULL, 'f5f12c1c0e4198218e598d6fe298c80b', '5f11f36ef76f3f2c0342cc7bfe78bc36', '2ce4cafc573521ce020efb2266c9d293', '58e7100b56fdd8d4968ceff17cca7e62'),
  ('sizzling-and-ramen-mesa', '23b2125d9a0de68264cacd57f5d9ca46', NULL, NULL, 'df5ab12a02ecb1e28aea5327605187d2', '52e643fc1ae80e00ef91fd0e4c2bffe9', '7fedc4847c1eb9533c2c9f9b4f919c17', '5f0f0057bd6421b3188500c861234ea2'),
  ('sweet-time-bakery-mesa', NULL, NULL, NULL, '24fa2fea42f7623479d9f3709999be36', 'dbf4700d64ed4ae70bd5b73203191184', '174b5899d870f5e38981f3ffbb2b763a', 'cc0c239f1f976107ce8beb0453e094ac'),
  ('thai-spices-mesa', NULL, NULL, NULL, '856fdcb028a95a2b3dabb030a0c8252a', 'c1503a4590c99bbf676a426016d8f31c', 'e34ea1e20e27bcdb97d37f6957a3b336', '3176f39edcb8f48f33b12ddc3c520dfa'),
  ('unphogettable-mesa', NULL, NULL, NULL, 'd9da3e3100c5e33de5998b8aec197be2', 'fd471ea18c43bcd7790fd23f281948db', '00aaf82f4605cb6295c615049a0ebf04', 'bbb10455dbfe93e642cdf54aca84f2f8'),
  ('wholly-grill-mesa', NULL, NULL, NULL, '59584d5fb049ea5b55b55618b4b12d3d', '226dcd8f48f6487012c3a0a6f3e6ea10', 'c1ae12c61b63a0c8e1ad965e68ea61c8', '0c73551687af92c701930f1485f08c8e'),
  ('zhengxin-chicken-steak-mesa', NULL, NULL, NULL, '58ac4b15b2bde80111720a2533b380b5', '74b7ecdc25569ae52254fd9b130d91bd', '35d2a060a456dce9bf4a42bec14076a3', '8362113df31a39ecfae619a26007b6f0'),
  ('a-ma-s-kitchen-and-pho-chandler', NULL, '9ed06044152fc31330ee424c6fde73b8', 'a37383181e5092c99f7bb13ccb0f2f08', '6221f15547128e60473debdec0c4a28f', 'b86b7e2b7d21ac3edb4e6151f456745f', '04e1cf7c79c8d3b71df20fd9dfbb0860', '2fc1c63a7fca76b74533eade6327696e'),
  ('cyclo-vietnamese-cuisine-chandler', NULL, '9afad9034ec7ce3aec4468f8c2f78f20', 'd4305b0f419ce26468fc9d79951c4101', 'efab2fa412eb686b3189b5cda3f75a07', '5a21b7ae9e29e6a05e155907d161e472', '4a89634046107c7f0788fc90bb7bbe24', '5c8d95d83b912b86b7378e801e4be10d'),
  ('ramen-hood-chandler', NULL, NULL, NULL, '2a3b894c9738fd589495945ea67eb7bb', '36f291be2452670960f56d2b7dc815a8', '50522d568078c8514f92d2b1a561bbf2', '0228ff8ddc25b8567a91c3b04643ed26'),
  ('85-degrees-chandler', 'eda06bb5269f2f0aaa1369a68f023940', '2c609b30e3af91b5db0be74499ebdd97', NULL, '9b050e200804f144813d18d1ef9643d5', 'f996f5a7cfdaaa43f83c390ddb1ecc9e', 'bd914a5474a6d72a614975aa0010bf56', 'b6e72b05c8d56cde1d2d66717600e39f'),
  ('meet-fresh-chandler', NULL, NULL, NULL, '2f97206a732c0da29d3936c933ef44e6', 'cb622172c1f0139f9b1a16df0fb95dd7', '84d61cee1a2cedfddf1f0c422cd0ea32', '21c26dfdb731cf1440e5e0ab15597236')
), checked as (
  select e.slug,
    (e.name_en is null or md5(b.name_en) = e.name_en)
    and (e.address is null or md5(b.address) = e.address)
    and (e.phone is null or md5(b.phone) = e.phone)
    and md5(b.short_description_en) = e.short_en and md5(b.short_description_zh_tw) = e.short_zh
    and md5(b.description_en) = e.desc_en and md5(b.description_zh_tw) = e.desc_zh as ok
  from expected e join public.businesses b on b.slug = e.slug
)
select count(*) as listings, count(*) filter (where ok) as all_fields_match,
       coalesce(string_agg(slug, ', ') filter (where not ok), '') as mismatched
from checked;
