'use client';

import { FreeOnlyToggle, LocationToggle, ResetFiltersButton } from '@/components/Common/FilterControls';
import { useI18n } from '@/i18n/useI18n';
import type { CulturePeriodKey } from '@/utils/culturePeriod';
import { GeoPoint } from '@/utils/geo';

import React from 'react';

import clsx from 'clsx';

import FloatingMapButton from './FloatingMapButton';

interface FeedFilterRailProps {
  isFreeOnly: boolean;
  onToggleFreeOnly: () => void;
  currentLocation: GeoPoint | null;
  onToggleLocation: () => void;
  isLocating: boolean;
  onResetFilters: () => void;
  isFiltered: boolean;
  period: CulturePeriodKey;
  onSelectPeriod: (period: CulturePeriodKey) => void;
}

const QUICK_PERIODS = [
  { key: 'today', label: '오늘', labelEn: 'Today' },
  { key: 'weekend', label: '이번 주말', labelEn: 'This weekend' },
] as const;

const FeedFilterRail = ({
  isFreeOnly,
  onToggleFreeOnly,
  currentLocation,
  onToggleLocation,
  isLocating,
  onResetFilters,
  isFiltered,
  period,
  onSelectPeriod,
}: FeedFilterRailProps) => {
  const { t } = useI18n();
  return (
    <div className='sticky top-[calc(3.5rem+env(safe-area-inset-top,0px))] z-20 bg-[var(--color-surface-primary)] sm:top-[calc(4rem+env(safe-area-inset-top,0px))]'>
      <div className='explore-frame feed-tools flex flex-wrap items-center gap-2 py-2'>
        {QUICK_PERIODS.map(({ key, label, labelEn }) => (
          <button
            key={key}
            type='button'
            onClick={() => onSelectPeriod(period === key ? 'all' : key)}
            aria-pressed={period === key}
            className={clsx(
              'flex min-h-11 shrink-0 items-center border px-3 text-sm font-bold transition-colors',
              period === key
                ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary)] text-[var(--color-brand-on-primary)]'
                : 'border-transparent bg-[var(--color-surface-chip)] text-[var(--color-text-primary)] hover:border-[var(--color-border-control)]'
            )}
          >
            {t(label, labelEn)}
          </button>
        ))}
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
