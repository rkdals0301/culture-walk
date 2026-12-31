'use client';

import { useI18n } from '@/i18n/useI18n';

import type { ReactNode } from 'react';

import SearchCancelIcon from '../../../public/assets/images/search-cancel-icon.svg';
import SearchIcon from '../../../public/assets/images/search-icon.svg';

interface MapSearchFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  compact?: boolean;
  /** Replaces the search glyph, e.g. with a way back. */
  leading?: ReactNode;
}

const MapSearchField = ({ id, value, onChange, compact = false, leading }: MapSearchFieldProps) => {
  const { t } = useI18n();
  return (
    <form
      role='search'
      className={`focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[var(--color-focus-ring)] flex items-center border border-[var(--color-input-border)] bg-[var(--color-input-bg)] ${
        compact ? 'h-11 gap-2 px-3' : 'h-11 gap-2.5 px-3.5'
      }`}
      onSubmit={event => {
        event.preventDefault();
        (event.currentTarget.querySelector('input') as HTMLInputElement | null)?.blur();
      }}
    >
      {leading ?? (
        <SearchIcon className={`${compact ? 'size-4' : 'size-[18px]'} shrink-0 text-[var(--color-brand-primary)]`} />
      )}
      <input
        id={id}
        type='text'
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={t('행사명·장소·지역 검색', 'Search events, venues, areas')}
        aria-label={t('문화행사 검색', 'Search events')}
        autoComplete='off'
        spellCheck={false}
        enterKeyHint='search'
        className='min-w-0 flex-1 self-stretch bg-transparent text-base font-medium placeholder:text-[var(--color-text-tertiary)] lg:text-sm focus:outline-none'
      />
      {value && (
        <button
          type='button'
          onClick={() => onChange('')}
          className={`flex shrink-0 items-center justify-center text-[var(--color-text-secondary)] transition hover:bg-[var(--color-interactive-hover)] hover:text-[var(--color-text-primary)] ${
            compact ? 'size-11' : 'size-11'
          }`}
          aria-label={t('검색어 초기화', 'Clear search')}
        >
          <SearchCancelIcon className={compact ? 'size-3.5' : 'size-4'} />
        </button>
      )}
    </form>
  );
};

export default MapSearchField;
