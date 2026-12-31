'use client';

import CultureImageFallback from '@/components/Common/CultureImageFallback';
import PosterImage from '@/components/Common/PosterImage';
import SwipeCarousel from '@/components/Common/SwipeCarousel';
import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureDetail } from '@/types/culture';
import { getCultureDetailViewModel } from '@/utils/cultureDetailViewModel';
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
    <div className='relative w-full overflow-hidden rounded-[var(--radius-panel)] bg-[var(--color-surface-chip)]'>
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
