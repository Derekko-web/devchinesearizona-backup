import { describe, expect, it } from 'vitest';
import { arizonaRepairHelp } from '@/lib/arizona-repair-help';
import { siteProfiles } from '@/lib/site-config';

const context = { cityNamesZh: siteProfiles.arizona.directory.cityNamesZh };
const urls = (q: string, city?: string) => arizonaRepairHelp({ q, city }, context).map((item) => item.href);

describe('Arizona repair resource links', () => {
  it('offers the license search and multilingual EPA page independently of any advertiser', () => {
    for (const q of ['水電', '水电', 'plumber', '人會說國語的電工', '空调', 'HVAC', 'electrical', 'contractors']) {
      const links = urls(q);
      expect(links.length, q).toBe(4);
      expect(links[0]).toBe('https://azroc.my.site.com/AZRoc/s/contractor-search');
      expect(links[1]).toContain('www.azag.gov/');
      expect(links[2]).toBe('https://211arizona.org/about-us/');
      expect(links[3]).toContain('www.epa.gov/lead/');
      expect(links.every((url) => new URL(url).protocol === 'https:' && !new URL(url).search)).toBe(true);
    }
    expect(arizonaRepairHelp({ category: 'home-services' }, context)).toHaveLength(4);
    for (const q of ['family physician', '水餃', 'Chinese school', '裝飾', '']) {
      expect(urls(q), q).toEqual([]);
    }
  });

  it('labels Pima County paid referrals separately and uses the reader’s language for Tucson only', () => {
    const options = { category: 'home-services', q: 'Tucson HVAC' };
    const en = arizonaRepairHelp(options, context, 'en');
    const zh = arizonaRepairHelp(options, context, 'zh');
    expect(en).toHaveLength(5);
    expect(en[3].href).toBe('https://pcoa.org/directory?cat_id=252');
    expect(en[3].detail.en).toContain('pay');
    expect(zh[3].href).toBe('https://pcoa.org/zh-CN/directory?cat_id=252');
    expect(zh[3].detail.zh).toContain('自費');
    expect(zh[2].detail.zh).toContain('口譯');
    expect(zh[4].href).toContain('www.epa.gov/lead/');
    expect(urls('土桑水管工')[3]).toContain('pcoa.org/');
    expect(urls('plumber', 'Tucson')[3]).toContain('pcoa.org/');
    for (const city of ['Chandler', 'Phoenix', 'Mesa']) {
      expect(urls('Tucson HVAC', city).some((url) => url.includes('pcoa.org'))).toBe(false);
      expect(urls('plumber', city).some((url) => url.includes('pcoa.org'))).toBe(false);
    }
  });

  it('shows a city program only if all recognized city information agrees', () => {
    expect(urls('鳳凰城電工')[1]).toContain('www.phoenix.gov/');
    expect(urls('plumber', 'Phoenix')[1]).toContain('www.phoenix.gov/');
    expect(urls('土桑水管工')[1]).toContain('Tucson-Water/');
    expect(urls('Tucson electrician', 'Tucson')[1]).toContain('Homeowner-Repair-Programs');
    expect(urls('Chandler HVAC')[1]).toContain('www.chandleraz.gov/');
    expect(urls('Tucson plumber', 'Mesa')[1]).toContain('www.azag.gov/');
    expect(urls('Mesa electrician')[1]).toContain('www.azag.gov/');
    expect(urls('HVAC', 'constructor')[1]).toContain('www.azag.gov/');
  });
});
