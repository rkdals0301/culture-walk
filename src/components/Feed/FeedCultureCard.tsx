'use client';

import { WalkMark } from '@/components/Common/WalkMark';
import CultureImageFallback from '@/components/Common/CultureImageFallback';
import SaveCultureButton from '@/components/Common/SaveCultureButton';
import { formatClassification, formatRegionName } from '@/i18n/koreanNames';
import { useI18n } from '@/i18n/useI18n';
import { FormattedCultureListItem } from '@/types/culture';
import { getCulturePriceTone } from '@/utils/cultureDisplayUtils';
import { formatCulturePeriodLabel } from '@/utils/culturePeriodLabel';
import { getCultureTimingStatus } from '@/utils/cultureTimingStatus';
import { GeoPoint, calculateDistanceMeters, formatDistance } from '@/utils/geo';

import React, { useMemo, useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import clsx from 'clsx';

interface FeedCultureCardProps {
  culture: FormattedCultureListItem;
  currentLocation?: GeoPoint | null;
  onOpenCulture: (culture: FormattedCultureListItem) => void;
  featured?: boolean;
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
  featured = false,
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
    <article className={clsx('feed-card relative flex flex-col', featured && 'walk-feature', ticket && 'walk-ticket', isAboveFold && 'feed-card-above-fold')}>
      <Link
        href={href(`/cultures/${culture.id}`)}
        prefetch={false}
        onClick={() => onOpenCulture(culture)}
        aria-label={accessibleLabel}
        className='walk-card-link group flex flex-col focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]'
      >
        <div className='walk-art relative aspect-[1/1.41] w-full overflow-hidden bg-[var(--color-surface-chip)]'>
          {hasCultureImage ? (
            <Image
              src={imgSrc}
              alt=''
              aria-hidden='true'
              fill
              sizes={ticket ? '112px' : featured ? '(min-width: 768px) 240px, 145px' : FEED_IMAGE_SIZES}
              quality={FEED_IMAGE_QUALITY}
              loading={isAboveFold ? 'eager' : 'lazy'}
              fetchPriority={isLcpCandidate ? 'high' : 'auto'}
              onError={() => setImageFailed(true)}
              className='object-contain'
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

        <div className='walk-caption pt-2.5'>
          {featured && <span className='walk-pick'><WalkMark />{t('산책 추천', 'Our pick')}</span>}
          <h3 className='line-clamp-2 text-[0.9375rem] font-bold leading-snug text-[var(--color-text-primary)] underline-offset-4 group-hover:underline sm:text-base'>
            {culture.title}
          </h3>
          <p className='mt-1 text-[0.8125rem] leading-[1.5] sm:text-sm text-[var(--color-text-secondary)]'>
            <span className='flex flex-wrap gap-x-2'>
              <span>{periodLabel}</span>
              {timing?.variant === 'urgent' && (
                <span className='font-bold text-[var(--color-accent-text)]'>{timing.text}</span>
              )}
            </span>
            <span className='flex flex-wrap gap-x-2'>
              <span className='max-w-full truncate'>{region}</span>
              {distance && <span className='shrink-0'>{distance}</span>}
              {priceLabel && <span className='shrink-0 font-bold text-[var(--color-text-primary)]'>{priceLabel}</span>}
            </span>
          </p>
          {featured && <span className="walk-more">{t("행사 보기", "View event")} ↗</span>}
        </div>
      </Link>
      {/* Mirrors the poster box so the button stays outside the link. */}
      <div className='walk-save pointer-events-none absolute inset-x-0 top-0 aspect-[1/1.41]'>
        <SaveCultureButton culture={culture} />
      </div>
    </article>
  );
};

export default React.memo(FeedCultureCard);
