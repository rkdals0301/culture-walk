'use client';

import { FreeOnlyToggle, LocationToggle, ResetFiltersButton, SortControl } from '@/components/Common/FilterControls';
import { useI18n } from '@/i18n/useI18n';
import type { MapSortMode } from '@/utils/exploreState';
import { GeoPoint } from '@/utils/geo';

import React from 'react';

import FloatingMapButton from './FloatingMapButton';

interface FeedFilterRailProps {
  isFreeOnly: boolean;
  onToggleFreeOnly: () => void;
  currentLocation: GeoPoint | null;
  onToggleLocation: () => void;
  isLocating: boolean;
  onResetFilters: () => void;
  isFiltered: boolean;
  sortMode: MapSortMode;
  onChangeSortMode: (mode: MapSortMode) => void;
}

const FeedFilterRail = ({
  isFreeOnly,
  onToggleFreeOnly,
  currentLocation,
  onToggleLocation,
  isLocating,
  onResetFilters,
  isFiltered,
  sortMode,
  onChangeSortMode,
}: FeedFilterRailProps) => {
  const { t } = useI18n();
  return (
    <div className='sticky top-[calc(3.5rem+env(safe-area-inset-top,0px))] z-20 bg-[var(--color-surface-primary)] sm:top-[calc(4rem+env(safe-area-inset-top,0px))]'>
      <div className='scrollbar-none mx-auto flex max-w-[90rem] items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6 lg:px-8'>
        <SortControl
          mode={sortMode}
          hasLocation={Boolean(currentLocation)}
          isLocating={isLocating}
          onChange={onChangeSortMode}
          size='md'
        />
        <FreeOnlyToggle isFreeOnly={isFreeOnly} onToggle={onToggleFreeOnly} size='md' />
        <LocationToggle
          isActive={Boolean(currentLocation)}
          aria-pressed={Boolean(currentLocation)}
          aria-label={
            isLocating
              ? t('위치 확인 취소', 'Cancel location request')
              : currentLocation
                ? t('내 주변 해제', 'Stop using my location')
                : t('내 위치', 'My location')
          }
          title={
            isLocating
              ? t('위치 확인 취소', 'Cancel location request')
              : currentLocation
                ? t('내 주변 해제', 'Stop using my location')
                : t('내 위치', 'My location')
          }
          isLocating={isLocating}
          onToggle={onToggleLocation}
          size='md'
        />
        {isFiltered && <ResetFiltersButton onReset={onResetFilters} size='md' />}
        <FloatingMapButton className='ml-auto hidden min-h-11 shrink-0 items-center bg-[var(--color-brand-primary)] px-5 text-sm font-bold text-[var(--color-brand-on-primary)] hover:bg-[var(--color-brand-hover)] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] lg:flex'>
          {t('지도에서 보기', 'View on the map')}
        </FloatingMapButton>
      </div>
    </div>
  );
};

export default React.memo(FeedFilterRail);
