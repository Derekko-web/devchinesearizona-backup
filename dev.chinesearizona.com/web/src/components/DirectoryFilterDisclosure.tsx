'use client';

import { SlidersHorizontal } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';

// The directory's one search row with a Filters button (#600). On a phone the
// filters stay folded away so results come first; from lg up they always show
// as a row under the search box. The panel starts hidden in the server HTML, so
// nothing moves when the page hydrates.
export function DirectoryFilterDisclosure({
  searchField,
  submitButton,
  panel,
  label,
  activeCount,
  panelClassName = '',
}: {
  searchField: ReactNode;
  submitButton: ReactNode;
  panel: ReactNode;
  label: string;
  activeCount: number;
  panelClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <div className="flex items-stretch gap-2">
        {searchField}
        <button
          ref={toggleRef}
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="directory-filter-panel"
          className={[
            'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[14px] border px-2.5 text-sm sm:px-3 font-semibold transition-colors lg:hidden',
            open || activeCount > 0
              ? 'border-brand-200 bg-brand-50 text-brand-800'
              : 'border-[#dfd0c0] bg-[#fffdfa] text-[#5f4c40]',
          ].join(' ')}
        >
          <SlidersHorizontal className="hidden h-4 w-4 max-[360px]:block sm:block" aria-hidden="true" />
          {label === 'Filters' ? <span className="max-[360px]:sr-only">{label}</span> : label}
          {activeCount > 0 ? (
            <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs font-semibold text-white">
              {activeCount}
            </span>
          ) : null}
        </button>
        {submitButton}
      </div>
      <div
        id="directory-filter-panel"
        className={`${open ? 'grid' : 'hidden lg:grid'} ${panelClassName}`}
        onKeyDown={(event) => {
          if (open && event.key === 'Escape' && toggleRef.current?.offsetWidth) {
            setOpen(false);
            toggleRef.current.focus();
          }
        }}
      >
        {panel}
      </div>
    </>
  );
}
