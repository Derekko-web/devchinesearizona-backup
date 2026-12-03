import { getDirectoryBusinesses, isPublicDirectoryBusiness } from '@/lib/directory';
import { isIllustrationImageUrl } from '@/lib/directory-ai-replacements';
import { linkableCategorySlugs } from '@/lib/metro-categories';
import { hasLiveDirectoryData, type SiteProfile } from '@/lib/site-config';
import type { Business, LocalizedText } from '@/lib/types';

// A way into the business directory from Hidden Arizona and news pages (#645),
// which get most search visits but linked only to more of the same. With a real
// city from the page's own data it shows a few listings from that city or its
// metro area; otherwise it links to the main directory sections. It is not a
// paid placement: paid status never moves a listing up here.

const ONRAMP_LISTING_LIMIT = 4;
const ONRAMP_FETCH_LIMIT = 1000;

// Restaurants, then markets, then the professional sections, as on the home page.
export const ONRAMP_SECTION_SLUGS = ['dining', 'shopping', 'real-estate', 'medical', 'legal-finance'];

type MetroArea = {
  label: LocalizedText;
  // The city whose directory page stands for the metro, when the metro is not
  // the whole directory; omitted for the Phoenix area, where /business is it.
  directoryCity?: string;
  cities: string[];
};

// Metro areas the Arizona directory covers, by the city names used in listings
// and Hidden Arizona places. Towns outside these get section links instead.
const ARIZONA_METRO_AREAS: MetroArea[] = [
  {
    label: { en: 'the Phoenix area', zh: '大鳳凰城地區' },
    cities: [
      'Phoenix',
      'Mesa',
      'Chandler',
      'Tempe',
      'Gilbert',
      'Scottsdale',
      'Glendale',
      'Peoria',
      'Surprise',
      'Goodyear',
      'Avondale',
      'Buckeye',
      'Queen Creek',
      'San Tan Valley',
      'Apache Junction',
      'Gold Canyon',
      'Fountain Hills',
      'Paradise Valley',
      'Cave Creek',
      'Carefree',
      'Sun City',
      'Sun City West',
      'Sun Lakes',
      'Litchfield Park',
      'Tolleson',
      'El Mirage',
      'Youngtown',
      'Laveen',
      'Ahwatukee',
      'Anthem',
      'New River',
      'Waddell',
      'Maricopa',
      'Guadalupe',
      'Rio Verde',
    ],
  },
  {
    label: { en: 'the Tucson area', zh: '土桑地區' },
    directoryCity: 'Tucson',
    cities: [
      'Tucson',
      'Oro Valley',
      'Marana',
      'Sahuarita',
      'Green Valley',
      'Vail',
      'Catalina',
      'Catalina Foothills',
      'Tanque Verde',
      'South Tucson',
      'Picture Rocks',
      'Corona de Tucson',
    ],
  },
];

export type DirectoryOnRampData =
  | {
      kind: 'listings';
      // The city from the page's own data.
      city: string;
      // 'city' when every listing shown is in that city, else 'metro'.
      scope: 'city' | 'metro';
      metroLabel?: LocalizedText;
      listings: Business[];
      // The directory page to link: the city's when it has listings, else the metro's.
      directoryCity?: string;
    }
  | { kind: 'sections'; categorySlugs: string[] };

function sameCity(a: string | undefined, b: string | undefined): boolean {
  return Boolean(a && b) && a!.trim().toLowerCase() === b!.trim().toLowerCase();
}

export function findMetroArea(city: string | undefined): MetroArea | undefined {
  return city ? ARIZONA_METRO_AREAS.find((metro) => metro.cities.some((item) => sameCity(item, city))) : undefined;
}

// Fuller listings first (own photo, phone, website, hours, description), then by name.
function completeness(business: Business): number {
  return [
    business.heroImage && !isIllustrationImageUrl(business.heroImage),
    business.phone,
    business.website,
    business.hours?.length,
    business.shortDescription?.en || business.shortDescription?.zh,
  ].filter(Boolean).length;
}

function byCompleteness(a: Business, b: Business): number {
  return completeness(b) - completeness(a) || a.name.en.localeCompare(b.name.en);
}

export function pickOnRampListings(
  businesses: Business[],
  city: string | undefined,
  { preferCategory, metroAreas = true }: { preferCategory?: string; metroAreas?: boolean } = {}
): Extract<DirectoryOnRampData, { kind: 'listings' }> | null {
  if (!city?.trim()) {
    return null;
  }

  const publicListings = businesses.filter(isPublicDirectoryBusiness);
  const metro = metroAreas ? findMetroArea(city) : undefined;
  const inCity = publicListings.filter((business) => sameCity(business.city, city));
  const inMetro = metro
    ? publicListings.filter(
        (business) => !sameCity(business.city, city) && metro.cities.some((item) => sameCity(item, business.city))
      )
    : [];
  const preferred = (list: Business[]) => list.filter((business) => business.categorySlug === preferCategory);
  const others = (list: Business[]) => list.filter((business) => business.categorySlug !== preferCategory);
  // Restaurants first on place pages; within each, the same city before the rest of the metro.
  const ordered = [
    ...preferred(inCity).sort(byCompleteness),
    ...preferred(inMetro).sort(byCompleteness),
    ...others(inCity).sort(byCompleteness),
    ...others(inMetro).sort(byCompleteness),
  ].slice(0, ONRAMP_LISTING_LIMIT);

  if (ordered.length === 0) {
    return null;
  }

  const scope = ordered.every((business) => sameCity(business.city, city)) ? 'city' : 'metro';
  return {
    kind: 'listings',
    city: inCity[0]?.city ?? city.trim(),
    scope,
    metroLabel: scope === 'metro' ? metro?.label : undefined,
    listings: ordered,
    directoryCity: inCity.length > 0 ? inCity[0].city : metro?.directoryCity,
  };
}

export function pickOnRampSections(businesses: Business[]): string[] {
  const linkable = new Set(linkableCategorySlugs(businesses.filter(isPublicDirectoryBusiness)));
  return ONRAMP_SECTION_SLUGS.filter((slug) => linkable.has(slug));
}

// One server read (the shared cached directory load); no client fetch.
export async function loadDirectoryOnRamp(
  site: SiteProfile,
  { city, preferCategory }: { city?: string; preferCategory?: string } = {}
): Promise<DirectoryOnRampData | null> {
  if (!hasLiveDirectoryData(site) || site.directory.listingSource.state !== 'live') {
    return null;
  }

  const businesses = await getDirectoryBusinesses({}, { limit: ONRAMP_FETCH_LIMIT, site });
  const listings = pickOnRampListings(businesses, city, { preferCategory, metroAreas: site.key === 'arizona' });
  if (listings) {
    return listings;
  }

  const categorySlugs = pickOnRampSections(businesses);
  return categorySlugs.length > 0 ? { kind: 'sections', categorySlugs } : null;
}
