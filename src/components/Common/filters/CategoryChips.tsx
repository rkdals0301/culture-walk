'use client';

import { useI18n } from '@/i18n/useI18n';
import { CULTURE_CATEGORY_OPTIONS, type CultureCategoryKey } from '@/utils/cultureCategory';

import clsx from 'clsx';

interface CategoryChipsProps {
  selected: CultureCategoryKey;
  onSelect: (category: CultureCategoryKey) => void;
  layout?: 'scroll' | 'grid';
  size?: 'sm' | 'md';
}

export const CategoryChips = ({ selected, onSelect, layout = 'scroll', size = 'md' }: CategoryChipsProps) => {
  const { t } = useI18n();
  return (
    <div
      className={clsx(
        layout === 'scroll'
          ? 'scrollbar-none flex items-center gap-1.5 overflow-x-auto pb-1'
          : 'grid grid-cols-5 gap-1.5'
      )}
      role='group'
      aria-label={t('문화행사 카테고리', 'Event types')}
    >
      {CULTURE_CATEGORY_OPTIONS.map(option => {
        const isSelected = selected === option.key;
        return (
          <button
            type='button'
            key={option.key}
            aria-pressed={isSelected}
            onClick={() => onSelect(option.key)}
            className={clsx(
              'walk-pill flex shrink-0 items-center justify-center font-bold transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]',
              size === 'sm' ? 'min-h-11 px-3 text-[0.8125rem]' : 'min-h-11 px-4 text-sm',
              isSelected
                ? 'border border-[var(--color-selected-border)] bg-[var(--color-selected-bg)] text-[var(--color-selected-text)]'
                : 'border border-transparent bg-[var(--color-surface-chip)] text-[var(--color-text-primary)] hover:border-[var(--color-border-control)] hover:bg-[var(--color-surface-secondary)] hover:text-[var(--color-text-primary)]'
            )}
          >
            <span className='truncate'>{t(option.label, option.labelEn)}</span>
          </button>
        );
      })}
    </div>
  );
};
