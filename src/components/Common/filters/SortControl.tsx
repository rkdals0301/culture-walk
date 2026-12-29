'use client';

import { useI18n } from '@/i18n/useI18n';
import type { MapSortMode } from '@/utils/exploreState';

import clsx from 'clsx';
import { Calendar, Navigation } from 'lucide-react';

export interface SortControlProps {
  mode: MapSortMode;
  hasLocation: boolean;
  isLocating: boolean;
  onChange: (mode: MapSortMode) => void;
  size?: 'sm' | 'md';
}

export const SortControl = ({ mode, hasLocation, isLocating, onChange, size = 'md' }: SortControlProps) => {
  const { t } = useI18n();
  return (
    <div
      className='flex shrink-0 border border-transparent bg-[var(--color-surface-chip)]'
      role='group'
      aria-label={t('행사 정렬 방식', 'Sort events')}
    >
      <button
        type='button'
        onClick={() => onChange('date')}
        aria-pressed={mode === 'date'}
        className={clsx(
          'flex shrink-0 items-center justify-center gap-1 whitespace-nowrap font-bold transition-all duration-150',
          size === 'sm' ? 'min-h-11 px-2 text-[0.8125rem]' : 'min-h-11 px-3 text-sm',
          mode === 'date'
            ? 'bg-[var(--color-brand-primary)] text-[var(--color-brand-on-primary)]'
            : 'text-[var(--color-text-primary)] hover:text-[var(--color-text-primary)]'
        )}
      >
        <Calendar className={size === 'sm' ? 'size-3' : 'size-3.5'} strokeWidth={2} />
        <span>{t('일정순', 'By date')}</span>
      </button>
      <button
        type='button'
        onClick={() => onChange('distance')}
        disabled={isLocating}
        aria-pressed={mode === 'distance'}
        aria-label={
          hasLocation
            ? t('거리순으로 정렬', 'Sort by distance')
            : t('현재 위치를 확인하고 거리순으로 정렬', 'Use my location and sort by distance')
        }
        title={
          hasLocation
            ? t('거리순으로 정렬', 'Sort by distance')
            : t('현재 위치를 확인하고 거리순으로 정렬', 'Use my location and sort by distance')
        }
        className={clsx(
          'flex shrink-0 items-center justify-center gap-1 whitespace-nowrap font-bold transition-all duration-150',
          size === 'sm' ? 'min-h-11 px-2 text-[0.8125rem]' : 'min-h-11 px-3 text-sm',
          mode === 'distance'
            ? 'bg-[var(--color-brand-primary)] text-[var(--color-brand-on-primary)]'
            : 'text-[var(--color-text-primary)] hover:text-[var(--color-text-primary)] disabled:cursor-not-allowed disabled:text-[var(--color-text-disabled)]'
        )}
      >
        <Navigation className={size === 'sm' ? 'size-3' : 'size-3.5'} strokeWidth={2} />
        <span>{t('거리순', 'By distance')}</span>
      </button>
    </div>
  );
};
