// Each page area's metadata lives in its own file in this folder. This file
// re-exports them so existing imports from '@/lib/page-metadata' keep working.
export { homeMetadata, cityContentUnavailableMetadata, publisherPageMetadata } from '@/lib/page-metadata/home';
export {
  directoryMetadata,
  addBusinessMetadata,
  advertiseMetadata,
  businessMetadata,
  metroCategoryMetadata,
  professionMetadata,
  cityCategoryMetadata,
} from '@/lib/page-metadata/directory';
export {
  communityMetadata,
  communityRadarMetadata,
  communityNewsMetadata,
  eventMetadata,
  articleMetadata,
  communityPostMetadata,
  profileMetadata,
} from '@/lib/page-metadata/community';
export {
  relocationMetadata,
  hiddenArizonaMetadata,
  discoverArizonaMetadata,
  discoverArizonaCategoryMetadata,
  discoverArizonaArticleMetadata,
  guideMetadata,
  hiddenArizonaEntryMetadata,
} from '@/lib/page-metadata/discover';
export {
  authMetadata,
  resetPasswordMetadata,
  dashboardMetadata,
  profileSettingsMetadata,
  adminMetadata,
} from '@/lib/page-metadata/account';
