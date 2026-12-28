import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { ContactMessageForm } from '@/components/forms/ContactMessageForm';
import { parseContactMessageInput } from '@/lib/advertise-inquiries';
import { INQUIRY_HONEYPOT_FIELD } from '@/lib/business-inquiry-fields';
import { buildListingSuggestion, listingSuggestionLimits } from '@/lib/listing-suggestion';

function suggestion(changes: Record<string, string> = {}) {
  const data = new FormData();
  const fields = {
    businessName: '  Desert Tea  ',
    businessCity: 'Mesa',
    businessSource: 'https://tea.example/menu?lang=zh&view=full',
    name: 'Private reader',
    contact: 'private@example.com',
    [INQUIRY_HONEYPOT_FIELD]: 'bot value',
    ...changes,
  };
  for (const [field, value] of Object.entries(fields)) data.set(field, value);
  return data;
}

describe('listing suggestions in the contact inbox', () => {
  it('uses the staff search prefix and excludes private and hidden fields', () => {
    expect(buildListingSuggestion('en', suggestion())).toEqual({
      message: [
        '[Listing suggestion]',
        'Business name: Desert Tea',
        'Arizona city: Mesa',
        'Public business website, phone or source: https://tea.example/menu?lang=zh&view=full',
      ].join('\n'),
    });
  });

  it('retains the same prefix in Chinese and accepts public phone numbers without requiring a URL', () => {
    expect(buildListingSuggestion('zh', suggestion({
      businessName: '沙漠茶館', businessSource: '(480) 555-0102', message: '  提供茶點\n和午餐  ',
    }))).toEqual({
      message: '[Listing suggestion]\n商家名稱：沙漠茶館\n亞利桑那州的城市：Mesa\n商家公開網站、電話或資料來源：(480) 555-0102\n補充說明：提供茶點 和午餐',
    });
  });

  it('keeps each public field on its own line and omits empty details', () => {
    const result = buildListingSuggestion('en', suggestion({
      businessSource: 'City directory\r\nMesa\u2028page 2', message: '  ',
    }));
    expect(result).toEqual({ message: expect.stringMatching(/source: City directory Mesa page 2$/) });
  });

  it.each(['businessName', 'businessCity', 'businessSource'])('requires a nonblank %s', (field) => {
    for (const locale of ['en', 'zh'] as const) {
      expect(buildListingSuggestion(locale, suggestion({ [field]: ' \t　' })))
        .toEqual({ field, error: expect.any(String) });
    }
  });

  it.each(Object.entries(listingSuggestionLimits))('rejects overlong %s without clipping it', (field, limit) => {
    expect(buildListingSuggestion('en', suggestion({ [field]: 'x'.repeat(limit + 1) })))
      .toEqual({ field, error: expect.any(String) });
  });

  it.each(['en', 'zh'] as const)('fits the existing contact parser at every field limit in %s', (locale) => {
    const data = suggestion(Object.fromEntries(
      Object.entries(listingSuggestionLimits).map(([name, limit]) => [name, '茶'.repeat(limit)])
    ));
    const result = buildListingSuggestion(locale, data);
    if ('error' in result) throw new Error(result.error);
    expect(result.message.length).toBeLessThan(2000);
    const contact = {
      kind: 'contact', name: data.get('name'), contact: data.get('contact'), message: result.message,
      pagePath: locale === 'zh' ? '/zh/contact' : '/contact',
    };
    expect(parseContactMessageInput(contact, locale)).toMatchObject(contact);
  });
});

describe('listing suggestion form', () => {
  it.each(['en', 'zh'] as const)('labels public details separately from private contact fields in %s', (locale) => {
    const html = renderToStaticMarkup(<ContactMessageForm locale={locale} intakeOnly suggestListing />);
    for (const [field, limit] of Object.entries(listingSuggestionLimits)) {
      const tag = html.match(new RegExp(`<(?:input|textarea) [^>]*name="${field}"[^>]*>`))?.[0] ?? '';
      const id = tag.match(/id="([^"]+)"/)?.[1];
      expect(html).toContain(`<label for="${id}"`);
      expect(tag.toLowerCase()).toContain(`maxlength="${limit}"`);
      expect(tag.includes('required')).toBe(field !== 'message');
      if (field !== 'message') expect(tag).toContain('type="text"');
    }
    expect(html).toContain(locale === 'zh' ? '你的聯絡資料（不公開）' : 'Your contact details (private)');
    expect(html).toContain(locale === 'zh' ? '送出建議' : 'Send suggestion');
    expect(html).toMatch(/<fieldset[^>]*>.*name="name".*name="contact".*<\/fieldset>/);
    expect(html).toContain(`name="${INQUIRY_HONEYPOT_FIELD}"`);
    expect(html).toContain('disabled=""');
  });

  it('keeps the ordinary required message and fields unless both flags are true', () => {
    const normal = renderToStaticMarkup(<ContactMessageForm locale="en" />);
    expect(renderToStaticMarkup(<ContactMessageForm locale="en" suggestListing />)).toBe(normal);
    const intake = renderToStaticMarkup(<ContactMessageForm locale="en" intakeOnly />);
    expect(normal).not.toContain('Gmail');
    expect(intake).toContain('private Gmail inbox');
    for (const html of [normal, intake]) {
      expect(html).not.toContain('businessSource');
      expect(html).toContain('Send message');
      expect(html).toMatch(/<textarea [^>]*name="message"[^>]*required[^>]*maxlength="2000"/i);
    }
  });
});
