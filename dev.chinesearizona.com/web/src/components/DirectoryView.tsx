'use client';

import { LayoutGrid, List } from 'lucide-react';
import { useEffect, useRef } from 'react';

import type { Locale } from '@/lib/types';
import styles from './DirectoryView.module.css';

const preference = 'chinesearizona:results-view';

// The native choices work without JavaScript. Remember only the display
// preference in this tab, never search terms, listing names or locations.
export function DirectoryView({ locale }: { locale: Locale }) {
  const compact = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      if (compact.current && sessionStorage.getItem(preference) === 'compact') {
        compact.current.checked = true;
      }
    } catch {
      // Private browsing can restrict storage. The choices still work.
    }
  }, []);

  // Restoring Compact also unchecks Cards in the browser. A native input
  // event still fires on the first switch back, even across hydration.
  function remember(value: string) {
    try {
      sessionStorage.setItem(preference, value);
    } catch {
      // Keep the local choice even when storage is disabled.
    }
  }

  return (
    <fieldset className={styles.view}>
      <legend className="sr-only">{locale === 'zh' ? '顯示方式' : 'Results view'}</legend>
      {[
        { value: 'cards', label: locale === 'zh' ? '卡片' : 'Cards', Icon: LayoutGrid },
        { value: 'compact', label: locale === 'zh' ? '精簡清單' : 'Compact list', Icon: List },
      ].map(({ value, label, Icon }) => (
        <label key={value} title={label}>
          <input
            type="radio"
            ref={value === 'compact' ? compact : undefined}
            name="directory-view"
            className="sr-only"
            value={value}
            defaultChecked={value === 'cards'}
            onInput={() => remember(value)}
          />
          <Icon size={18} aria-hidden="true" />
          <span className="sr-only">{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
