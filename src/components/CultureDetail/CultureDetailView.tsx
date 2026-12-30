'use client';

import CultureCategoryBadge from '@/components/Common/CultureCategoryBadge';
import AccessibilityInfo from '@/components/CultureDetail/AccessibilityInfo';
import AddToCalendar from '@/components/CultureDetail/AddToCalendar';
import {
  CultureDetailDesktopActions,
  CultureDetailMobileActions,
} from '@/components/CultureDetail/CultureDetailActions';
import CultureDetailFacts from '@/components/CultureDetail/CultureDetailFacts';
import CultureDetailGallery from '@/components/CultureDetail/CultureDetailGallery';
import CultureDetailHeader from '@/components/CultureDetail/CultureDetailHeader';
import CultureDetailSections from '@/components/CultureDetail/CultureDetailSections';
import EnglishSourceNote from '@/components/CultureDetail/EnglishSourceNote';
import { formatRegionName } from '@/i18n/koreanNames';
import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureDetail } from '@/types/culture';
import { getCultureDetailViewModel } from '@/utils/cultureDetailViewModel';
import { getCultureTimingStatus } from '@/utils/cultureTimingStatus';

import React, { useMemo } from 'react';

interface CultureDetailViewProps {
  culture: FormattedCultureDetail;
}

const CultureDetailView = ({ culture }: CultureDetailViewProps) => {
  const { locale, t } = useI18n();
  const detail = useMemo(() => getCultureDetailViewModel(culture, locale), [culture, locale]);
  const { imageList } = detail;

  const dday = useMemo(
    () => getCultureTimingStatus(culture.startDate, culture.endDate, new Date(), locale),
    [culture.startDate, culture.endDate, locale]
  );
  return (
    <div
      id='culture-detail-scroll-container'
      className='walk-rounded relative h-full overflow-y-auto bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] transition-colors selection:bg-[var(--color-brand-subtle)] selection:text-[var(--color-brand-primary)]'
    >
      <CultureDetailHeader culture={culture} />

      <div className='mx-auto max-w-[90rem] px-4 pb-[calc(7rem+env(safe-area-inset-bottom,0px))] pt-4 sm:px-6 sm:pt-8 lg:px-8 lg:pb-20'>
        <div className='lg:grid lg:grid-cols-[minmax(0,480px)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-12 xl:gap-x-16'>
          <div className='mb-4 max-w-3xl lg:col-start-2 lg:row-start-1 lg:mb-0'>
            <h1 className='text-[clamp(1.625rem,6.75vw,2.5rem)] font-extrabold leading-[1.16] tracking-[-0.045em] sm:text-5xl lg:text-[3.75rem] lg:leading-[1.1]'>
              {culture.title}
            </h1>

            <div className='mt-4 flex flex-wrap items-center gap-2 text-sm font-bold'>
              <CultureCategoryBadge classification={culture.classification} className='px-2.5 py-1.5 text-sm' />
              {dday && (
                <span
                  className={
                    dday.variant === 'urgent'
                      ? 'rounded-[var(--radius-control)] bg-[var(--color-accent-subtle)] px-2.5 py-1.5 leading-tight text-[var(--color-accent-text)]'
                      : 'rounded-[var(--radius-control)] bg-[var(--color-surface-chip)] px-2.5 py-1.5 leading-tight'
                  }
                >
                  {dday.text}
                </span>
              )}
              {culture.guName && <span className='px-1'>{formatRegionName(culture.guName, locale)}</span>}
            </div>
            <dl className='mt-3 grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-2 gap-y-1 text-sm lg:hidden' data-detail-summary>
              <dt className='text-[var(--color-text-secondary)]'>{t('일정', 'Dates')}</dt>
              <dd className='min-w-0 font-bold'>{culture.displayDate}</dd>
              <dt className='text-[var(--color-text-secondary)]'>{t('장소', 'Venue')}</dt>
              <dd className='min-w-0 truncate font-bold'>{detail.venueName || t('장소 정보 없음', 'No venue information')}</dd>
              <dt className='text-[var(--color-text-secondary)]'>{t('관람료', 'Price')}</dt>
              <dd className='line-clamp-2 min-w-0 font-bold'>{detail.displayFee}</dd>
            </dl>
          </div>

          <div className='lg:sticky lg:top-[calc(5rem+env(safe-area-inset-top,0px))] lg:col-start-1 lg:row-span-2 lg:row-start-1'>
            <CultureDetailGallery culture={culture} imageList={imageList} />
            <CultureDetailDesktopActions culture={culture} />
          </div>

          <div className='max-w-3xl lg:col-start-2 lg:row-start-2'>
            <EnglishSourceNote culture={culture} />

            <CultureDetailFacts culture={culture} detail={detail} />

            <AddToCalendar culture={culture} />

            <AccessibilityInfo culture={culture} />

            <CultureDetailSections culture={culture} detail={detail} />
          </div>
        </div>
      </div>

      <CultureDetailMobileActions culture={culture} />
    </div>
  );
};

export default React.memo(CultureDetailView);
