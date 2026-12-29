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
  const { locale } = useI18n();
  const detail = useMemo(() => getCultureDetailViewModel(culture, locale), [culture, locale]);
  const { imageList } = detail;

  const dday = useMemo(
    () => getCultureTimingStatus(culture.startDate, culture.endDate, new Date(), locale),
    [culture.startDate, culture.endDate, locale]
  );
  return (
    <div
      id='culture-detail-scroll-container'
      className='relative h-full overflow-y-auto bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] transition-colors selection:bg-[var(--color-brand-subtle)] selection:text-[var(--color-brand-primary)]'
    >
      <CultureDetailHeader culture={culture} />

      <div className='mx-auto max-w-[90rem] px-4 pb-28 pt-4 sm:px-6 sm:pb-32 sm:pt-8 lg:px-8 lg:pb-20'>
        <div className='lg:grid lg:grid-cols-[minmax(0,480px)_minmax(0,1fr)] lg:items-start lg:gap-12 xl:gap-16'>
          {/* The poster is the visual anchor. Everything around it stays serviceable. */}
          <div className='lg:sticky lg:top-20'>
            <CultureDetailGallery culture={culture} imageList={imageList} />

            <CultureDetailDesktopActions culture={culture} />
          </div>

          <div className='mt-6 max-w-3xl lg:mt-0'>
            <h1 className='text-[clamp(2.1rem,9.4vw,2.75rem)] font-extrabold leading-[1.16] tracking-[-0.045em] sm:text-5xl lg:text-[3.75rem] lg:leading-[1.1]'>
              {culture.title}
            </h1>

            <div className='mt-4 flex flex-wrap items-center gap-2 text-sm font-bold'>
              <CultureCategoryBadge classification={culture.classification} className='px-2.5 py-1.5 text-sm' />
              {dday && (
                <span
                  className={
                    dday.variant === 'urgent'
                      ? 'bg-[var(--color-brand-primary)] px-2.5 py-1.5 leading-tight text-[var(--color-brand-on-primary)]'
                      : 'bg-[var(--color-surface-chip)] px-2.5 py-1.5 leading-tight'
                  }
                >
                  {dday.text}
                </span>
              )}
              {culture.guName && <span className='px-1'>{formatRegionName(culture.guName, locale)}</span>}
            </div>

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
