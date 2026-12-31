'use client';

import FilterChip from '@/components/Common/FilterChip';
import { useI18n } from '@/i18n/useI18n';
import { CULTURE_CATEGORY_OPTIONS, type CultureCategoryKey } from '@/utils/cultureCategory';
import type { CulturePeriodKey } from '@/utils/culturePeriod';
import { GeoPoint } from '@/utils/geo';

import React from 'react';

import { LocateFixed, RotateCcw } from 'lucide-react';

import FloatingMapButton from './FloatingMapButton';

interface FeedFilterRailProps {
  category: CultureCategoryKey;
  onSelectCategory: (category: CultureCategoryKey) => void;
  isFreeOnly: boolean;
  onToggleFreeOnly: () => void;
  currentLocation: GeoPoint | null;
  onToggleLocation: () => void;
  isLocating: boolean;
  onShowAll: () => void;
  onResetFilters: () => void;
  isFiltered: boolean;
  period: CulturePeriodKey;
  onSelectPeriod: (period: CulturePeriodKey) => void;
}

const categoryOf = (key: CultureCategoryKey) => CULTURE_CATEGORY_OPTIONS.find(option => option.key === key)!;

const FeedFilterRail = ({
  category,
  onSelectCategory,
  isFreeOnly,
  onToggleFreeOnly,
  currentLocation,
  onToggleLocation,
  isLocating,
  onShowAll,
  onResetFilters,
  isFiltered,
  period,
  onSelectPeriod,
}: FeedFilterRailProps) => {
  const { t } = useI18n();

  const periodChip = (key: CulturePeriodKey, label: string) => (
    <FilterChip aria-pressed={period === key} onClick={() => onSelectPeriod(period === key ? 'all' : key)}>
      {label}
    </FilterChip>
  );
  const categoryChip = (key: CultureCategoryKey) => (
    <FilterChip aria-pressed={category === key} onClick={() => onSelectCategory(category === key ? 'all' : key)}>
      {t(categoryOf(key).label, categoryOf(key).labelEn)}
    </FilterChip>
  );
  const locationLabel = isLocating
    ? t('위치 확인 취소', 'Cancel location request')
    : currentLocation
      ? t('내 주변 해제', 'Stop using my location')
      : t('내 위치', 'My location');

  return (
    <div className='sticky top-[calc(3.5rem+env(safe-area-inset-top,0px))] z-20 bg-[var(--color-surface-primary)] sm:top-[calc(4rem+env(safe-area-inset-top,0px))]'>
      <div className='explore-frame flex items-center gap-2 py-1'>
        <div className='feed-tools walk-chip-rail -mr-1 min-w-0 flex-1 py-0.5'>
          {/* First, so it is in view without scrolling the row. */}
          {isFiltered && (
            <FilterChip onClick={onResetFilters} aria-label={t('필터 조건 초기화', 'Reset filters')}>
              <RotateCcw aria-hidden='true' className='size-3.5' />
              {t('초기화', 'Reset')}
            </FilterChip>
          )}
          <FilterChip aria-pressed={category === 'all' && period === 'all' && !isFreeOnly} onClick={onShowAll}>
            {t('전체', 'All')}
          </FilterChip>
          {periodChip('weekend', t('이번 주말', 'This weekend'))}
          <FilterChip aria-pressed={isFreeOnly} onClick={onToggleFreeOnly}>
            {t('무료만', 'Free only')}
          </FilterChip>
          {categoryChip('exhibition')}
          {categoryChip('performance')}
          <FilterChip
            aria-pressed={Boolean(currentLocation)}
            aria-label={locationLabel}
            title={locationLabel}
            onClick={onToggleLocation}
          >
            <LocateFixed aria-hidden='true' className='size-3.5' />
            {isLocating ? t('취소', 'Cancel') : t('내 위치', 'My location')}
          </FilterChip>
          {periodChip('today', t('오늘', 'Today'))}
          {categoryChip('festival')}
          {categoryChip('education')}
        </div>
        <FloatingMapButton className='rounded-[var(--radius-control)] hidden min-h-11 shrink-0 items-center bg-[var(--color-brand-primary)] px-5 text-sm font-bold text-[var(--color-brand-on-primary)] hover:bg-[var(--color-brand-hover)] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] lg:flex'>
          {t('지도에서 보기', 'View on the map')}
        </FloatingMapButton>
      </div>
    </div>
  );
};

export default React.memo(FeedFilterRail);
