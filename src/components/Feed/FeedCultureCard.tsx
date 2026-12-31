'use client';

import CultureImageFallback from '@/components/Common/CultureImageFallback';
import DetailNavigationSkeleton from '@/components/Common/DetailNavigationSkeleton';
import PosterImage from '@/components/Common/PosterImage';
import SaveCultureButton from '@/components/Common/SaveCultureButton';
import { formatClassification, formatRegionName } from '@/i18n/koreanNames';
import { useI18n } from '@/i18n/useI18n';
import { FormattedCultureListItem } from '@/types/culture';
import { getCulturePriceTone } from '@/utils/cultureDisplayUtils';
import { formatCulturePeriodLabel } from '@/utils/culturePeriodLabel';
import { getCultureTimingStatus } from '@/utils/cultureTimingStatus';
import { GeoPoint, calculateDistanceMeters, formatDistance } from '@/utils/geo';

import React, { useMemo, useState } from 'react';

import Link from 'next/link';

import clsx from 'clsx';

interface FeedCultureCardProps {
  culture: FormattedCultureListItem;
  currentLocation?: GeoPoint | null;
  onOpenCulture: (culture: FormattedCultureListItem) => void;
  ticket?: boolean;
  isAboveFold?: boolean;
  isLcpCandidate?: boolean;
}

const FEED_IMAGE_SIZES =
  '(min-width: 1440px) 329px, (min-width: 1024px) calc((100vw - 124px) / 4), (min-width: 768px) calc((100vw - 80px) / 3), (min-width: 640px) calc((100vw - 58px) / 2), calc((100vw - 42px) / 2)';
const FEED_IMAGE_QUALITY = 65;

const FeedCultureCard = ({
  culture,
  currentLocation = null,
  onOpenCulture,
  ticket = false,
  isAboveFold = false,
  isLcpCandidate = false,
}: FeedCultureCardProps) => {
  const { href, locale, t } = useI18n();
  const [imageFailed, setImageFailed] = useState(false);
  const imgSrc = culture.mainImage;
  const hasCultureImage =
    typeof imgSrc === 'string' && Boolean(imgSrc.trim()) && !imageFailed && !imgSrc.includes('/assets/images/logo');

  const distance = useMemo(() => {
    return currentLocation
      ? formatDistance(calculateDistanceMeters(currentLocation, { lat: culture.lat, lng: culture.lng }))
      : null;
  }, [currentLocation, culture.lat, culture.lng]);

  const timing = useMemo(
    () => getCultureTimingStatus(culture.startDate, culture.endDate, new Date(), locale),
    [culture.startDate, culture.endDate, locale]
  );
  const periodLabel =
    formatCulturePeriodLabel(culture.startDate, culture.endDate, new Date(), locale) ?? culture.displayDate;
  const shortPeriodLabel =
    formatCulturePeriodLabel(culture.startDate, culture.endDate, new Date(), locale, { compact: true }) ??
    culture.displayDate;
  const region = culture.guName ? formatRegionName(culture.guName, locale) : t('전국', 'Nationwide');
  const priceTone = getCulturePriceTone(culture);
  const priceLabel =
    priceTone === 'free'
      ? t('무료', 'Free')
      : priceTone === 'partial'
        ? t('부분 무료', 'Partly free')
        : priceTone === 'paid'
          ? t('유료', 'Paid')
          : null;
  const accessibleLabel = [
    culture.title,
    culture.displayDate,
    timing?.text,
    formatClassification(culture.classification, locale),
    region,
    distance,
    culture.displayPlace,
    priceLabel,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article className={clsx('feed-card relative flex flex-col', ticket && 'walk-ticket', isAboveFold && 'feed-card-above-fold')}>
      <Link
        href={href(`/cultures/${culture.id}`)}
        prefetch={false}
        onClick={() => onOpenCulture(culture)}
        aria-label={accessibleLabel}
        className='walk-card-link group flex flex-col focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]'
      >
        <div className='walk-art relative aspect-[1/1.41] w-full overflow-hidden bg-[var(--color-surface-chip)]'>
          {hasCultureImage ? (
            <PosterImage
              src={imgSrc}
              alt=''
              aria-hidden='true'
              fit='smart'
              sizes={ticket ? '112px' : FEED_IMAGE_SIZES}
              quality={FEED_IMAGE_QUALITY}
              loading={isAboveFold ? 'eager' : 'lazy'}
              fetchPriority={isLcpCandidate ? 'high' : 'auto'}
              onError={() => setImageFailed(true)}
            />
          ) : (
            <CultureImageFallback
              title={culture.title}
              classification={culture.classification}
              details={[periodLabel, region]}
              decorative
            />
          )}
        </div>

        <div className='walk-caption pt-2'>
          {(timing?.variant === 'urgent' || priceLabel) && (
            <p className='mb-1 flex flex-wrap gap-1'>
              {timing?.variant === 'urgent' && <span className='walk-badge walk-badge-urgent'>{timing.text}</span>}
              {priceLabel && <span className='walk-badge'>{priceLabel}</span>}
            </p>
          )}
          <h3 className='line-clamp-2 text-[0.9375rem] font-bold leading-snug text-[var(--color-text-primary)] underline-offset-4 group-hover:underline sm:text-base'>
            {culture.title}
          </h3>
          <p className='mt-0.5 flex flex-wrap gap-x-1 text-[0.8125rem] leading-[1.5] text-[var(--color-text-secondary)] sm:text-sm'>
            <span className='max-w-full truncate'>{region}</span>
            {distance && <span className='shrink-0'>· {distance}</span>}
            <span className='shrink-0'>· {shortPeriodLabel}</span>
          </p>
        </div>
        <DetailNavigationSkeleton />
      </Link>
      {/* Mirrors the poster box so the button stays outside the link. */}
      <div className='walk-save pointer-events-none absolute inset-x-0 top-0 aspect-[1/1.41]'>
        <SaveCultureButton culture={culture} />
      </div>
    </article>
  );
};

export default React.memo(FeedCultureCard);
