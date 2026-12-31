'use client';

import CultureImageFallback from '@/components/Common/CultureImageFallback';
import PosterImage from '@/components/Common/PosterImage';
import SwipeCarousel from '@/components/Common/SwipeCarousel';
import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureDetail } from '@/types/culture';
import { getCultureDetailViewModel } from '@/utils/cultureDetailViewModel';
import { formatCultureDetailText, hasMeaningfulCultureValue } from '@/utils/cultureUtils';
import { recallImageRatio } from '@/utils/posterRatio';

import { useState } from 'react';

interface CultureDetailPosterProps {
  culture: FormattedCultureDetail;
  imageSrc?: string;
  imageFailed?: boolean;
  onImageError?: () => void;
  /** Lets a swipe across the pictures move the selection. */
  onSelectImage?: (url: string) => void;
  priority?: boolean;
}

/** Widest and tallest shapes the frame takes, as height over width. */
const FRAME_RATIO_LIMITS = [0.6, 4 / 3] as const;

export const CultureDetailPoster = ({
  culture,
  imageSrc = culture.mainImage,
  imageFailed = false,
  onImageError,
  onSelectImage,
  priority = false,
}: CultureDetailPosterProps) => {
  const { t } = useI18n();
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const hasCultureImage =
    typeof imageSrc === 'string' &&
    Boolean(imageSrc.trim()) &&
    !imageFailed &&
    !imageSrc.includes('/assets/images/logo');
  const { imageList } = getCultureDetailViewModel(culture);
  const selectedIndex = imageSrc ? imageList.indexOf(imageSrc) : -1;
  const images = onSelectImage && selectedIndex >= 0 ? imageList : [imageSrc ?? ''];
  const index = images === imageList ? selectedIndex : 0;
  // The first picture shapes the frame, so swiping keeps the rest of the sheet still.
  const firstRatio = ratios[images[0]] ?? recallImageRatio(images[0]) ?? FRAME_RATIO_LIMITS[1];
  const frameRatio = Math.min(Math.max(firstRatio, FRAME_RATIO_LIMITS[0]), FRAME_RATIO_LIMITS[1]);

  return (
    <div className='relative w-full overflow-hidden bg-[var(--color-surface-chip)]'>
      {hasCultureImage ? (
        <div className='relative max-h-[380px] w-full overflow-hidden' style={{ aspectRatio: 1 / frameRatio }}>
          <SwipeCarousel
            count={images.length}
            index={index}
            onIndexChange={next => onSelectImage?.(images[next])}
            label={t('행사 사진', 'Event photos')}
            className='size-full'
            renderSlide={slide => (
              <PosterImage
                src={images[slide]}
                alt={slide === index ? culture.title : ''}
                fit='backdrop'
                sizes='(min-width: 1024px) 520px, 100dvw'
                priority={priority && slide === 0}
                onError={slide === index ? onImageError : undefined}
                onRatio={ratio => setRatios(current => ({ ...current, [images[slide]]: ratio }))}
              />
            )}
          />
        </div>
      ) : (
        <div className='aspect-[16/9] w-full'>
          <CultureImageFallback
            title={culture.title}
            classification={culture.classification}
            details={[culture.displayDate]}
            ratio={0.56}
          />
        </div>
      )}
    </div>
  );
};

interface CultureDetailFactsProps {
  culture: FormattedCultureDetail;
  extended?: boolean;
}

export const CultureDetailFacts = ({ culture, extended = false }: CultureDetailFactsProps) => {
  const { locale, t } = useI18n();
  const {
    address,
    contactSegments,
    displayFee: fee,
    duration,
    eventTime,
    hasSeparateAddress,
    venueName,
  } = getCultureDetailViewModel(culture, locale);

  return (
    <dl className='border-t border-[var(--color-detail-divider)] text-sm'>
      <div className='flex items-baseline justify-between gap-4 py-3.5'>
        <dt className='shrink-0 text-sm font-medium text-[var(--color-text-secondary)]'>{t('일정', 'Dates')}</dt>
        <dd className='text-right font-semibold text-[var(--color-text-primary)]'>{culture.displayDate}</dd>
      </div>
      <div className='flex items-baseline justify-between gap-4 py-3.5'>
        <dt className='shrink-0 text-sm font-medium text-[var(--color-text-secondary)]'>{t('장소', 'Venue')}</dt>
        <dd className='break-words text-right font-semibold text-[var(--color-text-primary)]'>
          {venueName || t('장소 정보 없음', 'No venue information')}
        </dd>
      </div>
      {extended && hasSeparateAddress && (
        <div className='flex items-baseline justify-between gap-4 py-3.5'>
          <dt className='shrink-0 text-sm font-medium text-[var(--color-text-secondary)]'>
            {t('주소', 'Address (Korean)')}
          </dt>
          <dd className='break-words text-right font-semibold text-[var(--color-text-primary)]'>{address}</dd>
        </div>
      )}
      <div className='flex items-baseline justify-between gap-4 py-3.5'>
        <dt className='shrink-0 text-sm font-medium text-[var(--color-text-secondary)]'>{t('관람료', 'Admission')}</dt>
        <dd className='whitespace-pre-line break-words text-right font-semibold text-[var(--color-text-primary)]'>
          {fee}
        </dd>
      </div>
      {extended && hasMeaningfulCultureValue(culture.useTarget) && (
        <div className='flex items-baseline justify-between gap-4 py-3.5'>
          <dt className='shrink-0 text-sm font-medium text-[var(--color-text-secondary)]'>
            {t('대상', 'Who it is for')}
          </dt>
          <dd className='break-words text-right font-semibold text-[var(--color-text-primary)]'>{culture.useTarget}</dd>
        </div>
      )}
      {extended && hasMeaningfulCultureValue(culture.organizationName) && (
        <div className='flex items-baseline justify-between gap-4 py-3.5'>
          <dt className='shrink-0 text-sm font-medium text-[var(--color-text-secondary)]'>
            {t('주최·주관', 'Organizer')}
          </dt>
          <dd className='whitespace-pre-line break-words text-right font-semibold text-[var(--color-text-primary)]'>
            {culture.organizationName}
          </dd>
        </div>
      )}
      {extended && eventTime && (
        <div className='flex items-baseline justify-between gap-4 py-3.5'>
          <dt className='shrink-0 text-sm font-medium text-[var(--color-text-secondary)]'>{t('운영 시간', 'Hours')}</dt>
          <dd className='whitespace-pre-line break-words text-right font-semibold text-[var(--color-text-primary)]'>
            {formatCultureDetailText(eventTime)}
          </dd>
        </div>
      )}
      {extended && duration && (
        <div className='flex items-baseline justify-between gap-4 py-3.5'>
          <dt className='shrink-0 text-sm font-medium text-[var(--color-text-secondary)]'>
            {t('소요 시간', 'Duration')}
          </dt>
          <dd className='whitespace-pre-line break-words text-right font-semibold text-[var(--color-text-primary)]'>
            {formatCultureDetailText(duration)}
          </dd>
        </div>
      )}
      {extended && contactSegments.length > 0 && (
        <div className='flex items-start justify-between gap-4 py-3.5'>
          <dt className='shrink-0 pt-0.5 text-sm font-medium text-[var(--color-text-secondary)]'>
            {t('문의', 'Contact')}
          </dt>
          <dd className='flex min-w-0 flex-wrap justify-end gap-x-2.5 gap-y-1 text-right font-semibold text-[var(--color-text-primary)]'>
            {contactSegments.map((segment, index) =>
              segment.type === 'phone' ? (
                <a
                  key={`${segment.type}-${segment.value}-${index}`}
                  href={`tel:${segment.value.replace(/[^0-9+]/g, '')}`}
                  className='text-[var(--color-brand-primary)] underline-offset-2 hover:underline'
                >
                  {segment.value}
                </a>
              ) : (
                <span key={`${segment.type}-${index}`} className='whitespace-pre-line break-words'>
                  {segment.value}
                </span>
              )
            )}
          </dd>
        </div>
      )}
    </dl>
  );
};
