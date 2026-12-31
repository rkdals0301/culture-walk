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
import LanguageLink from '@/components/Navigation/LanguageLink';
import ThemeToggleButton from '@/components/Theme/ThemeToggleButton';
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

      <div className='mx-auto max-w-[90rem] px-4 pb-[calc(7rem+env(safe-area-inset-bottom,0px))] sm:px-6 lg:px-8 lg:pb-20 lg:pt-8'>
        <div className='lg:grid lg:grid-cols-[minmax(0,480px)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-12 xl:gap-x-16'>
          <div className='-mx-4 sm:-mx-6 lg:sticky lg:top-[calc(5rem+env(safe-area-inset-top,0px))] lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mx-0'>
            <CultureDetailGallery culture={culture} imageList={imageList} />
            <CultureDetailDesktopActions culture={culture} />
          </div>

          <div className='mt-4 max-w-3xl lg:col-start-2 lg:row-start-1 lg:mt-0'>
            <div className='flex flex-wrap items-center gap-1.5 text-[0.8125rem] font-bold'>
              {dday && (
                <span className={dday.variant === 'urgent' ? 'walk-badge walk-badge-urgent' : 'walk-badge'}>
                  {dday.text}
                </span>
              )}
              <CultureCategoryBadge classification={culture.classification} className='walk-badge' />
            </div>
            <h1 className='mt-2 text-[clamp(1.5rem,6.5vw,2.25rem)] font-extrabold leading-[1.22] tracking-[-0.03em] sm:text-4xl lg:text-5xl'>
              {culture.title}
            </h1>
          </div>

          <div className='max-w-3xl lg:col-start-2 lg:row-start-2'>
            <EnglishSourceNote culture={culture} />

            <CultureDetailFacts culture={culture} detail={detail} className='mt-4' />

            <AddToCalendar culture={culture} />

            <AccessibilityInfo culture={culture} />

            <CultureDetailSections culture={culture} detail={detail} />

            {/* The phone header has no room for these, so they close the page. */}
            <div className='walk-bar-tools mt-10 flex items-center justify-center gap-2 lg:hidden'>
              <LanguageLink />
              <ThemeToggleButton />
            </div>
          </div>
        </div>
      </div>

      <CultureDetailMobileActions culture={culture} />
    </div>
  );
};

export default React.memo(CultureDetailView);
