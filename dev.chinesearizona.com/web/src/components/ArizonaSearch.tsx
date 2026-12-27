'use client';

import { ArrowUpRight, ChevronDown, MapPin, Search } from 'lucide-react';
import { useId, useState, type KeyboardEvent } from 'react';
import { withLocale } from '@/lib/routing';
import type { Locale } from '@/lib/types';
import styles from './ArizonaSearch.module.css';

type SearchChoice = { slug: string; name: string; alias?: string; city: string };

export function ArizonaSearch({ locale, businesses, cities }: {
  locale: Locale;
  businesses: SearchChoice[];
  cities: { value: string; label: string }[];
}) {
  const zh = locale === 'zh';
  const label = zh ? '搜尋商家、服務或關鍵字' : 'Search businesses or services';
  const listId = useId();
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const [open, setOpen] = useState(false);
  const [composing, setComposing] = useState(false);
  const [active, setActive] = useState(-1);
  const needle = query.trim().toLowerCase();
  // Only match public names locally. Free-text requests continue through the
  // directory's full bilingual service, language and synonym matching.
  const matches = needle && !composing ? businesses.filter((entry) =>
    (!city || city === entry.city) &&
    (entry.name.toLowerCase().includes(needle) || entry.alias?.toLowerCase().includes(needle))
  ).slice(0, 5) : [];
  const visible = open && matches.length > 0;

  function close() {
    setOpen(false);
    setActive(-1);
  }

  function visit(result: SearchChoice) {
    close();
    window.location.assign(withLocale(locale, '/business/' + encodeURIComponent(result.slug)));
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || composing) return;
    if (event.key === 'Escape' && visible) {
      event.preventDefault();
      close();
    } else if (event.key === 'Enter' && visible && matches[active]) {
      event.preventDefault();
      visit(matches[active]);
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && matches.length) {
      event.preventDefault();
      setOpen(true);
      const next = event.key === 'ArrowDown'
        ? (active + 1) % matches.length
        : active < 1 ? matches.length - 1 : active - 1;
      setActive(next);
      requestAnimationFrame(() => document.getElementById(listId + '-' + next)?.scrollIntoView({ block: 'nearest' }));
    }
  }

  return (
    <form role="search" action={withLocale(locale, '/business')} className={styles.form}>
      <input type="hidden" name="sort" value="featured" />
      <div className={styles.keyword}>
        <Search size={21} aria-hidden="true" />
        <input
          type="text" name="q" role="combobox" enterKeyHint="search" autoComplete="off"
          placeholder={label} aria-label={label} aria-autocomplete="list"
          aria-expanded={visible} aria-controls={visible ? listId : undefined}
          aria-activedescendant={visible && active >= 0 ? listId + '-' + active : undefined}
          onKeyDown={onKeyDown} onBlur={close}
          onFocus={event => { setQuery(event.target.value); setOpen(true); }}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={() => setComposing(false)}
          onChange={event => { setQuery(event.target.value); setOpen(true); setActive(-1); }}
        />
      </div>
      {visible && (
        <ul id={listId} role="listbox" aria-label={zh ? '符合的商家' : 'Matching businesses'} className={styles.matches}>
          {matches.map((entry, index) => (
            <li key={entry.slug} id={listId + '-' + index} role="option" aria-selected={active === index}
              onMouseDown={event => event.preventDefault()} onClick={() => visit(entry)}>
              <span>{entry.name}</span>
              <small>{cities.find(item => item.value === entry.city)?.label}</small>
              <ArrowUpRight size={16} aria-hidden="true" />
            </li>
          ))}
        </ul>
      )}
      <div className={styles.city}>
        <MapPin size={19} aria-hidden="true" />
        <select name="city" defaultValue="" aria-label={zh ? '城市' : 'City'}
          onFocus={event => setCity(event.target.value)} onChange={event => setCity(event.target.value)}>
          <option value="">{zh ? '全部城市' : 'All cities'}</option>
          {cities.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </div>
      <button type="submit">{zh ? '搜尋' : 'Search'}</button>
    </form>
  );
}
