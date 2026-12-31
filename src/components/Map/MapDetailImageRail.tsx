'use client';

import CultureImageFallback from '@/components/Common/CultureImageFallback';
import PosterImage from '@/components/Common/PosterImage';
import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureDetail } from '@/types/culture';

interface MapDetailImageRailProps {
  culture: FormattedCultureDetail;
  imageSrc?: string;
  failedAdditionalImages: Record<string, boolean>;
  onSelectImage: (url: string) => void;
  onAdditionalImageError: (url: string) => void;
}

export const MapDetailImageRail = ({
  culture,
  imageSrc,
  failedAdditionalImages,
  onSelectImage,
  onAdditionalImageError,
}: MapDetailImageRailProps) => {
  const { t } = useI18n();
  if ((culture.additionalImages ?? []).length === 0) return null;

  return (
    <div className='flex gap-2.5 overflow-x-auto pb-1' aria-label={t('행사 추가 이미지', 'More photos of this event')}>
      {(culture.additionalImages ?? []).map(image => (
        <button
          type='button'
          key={image.url}
          onClick={() => onSelectImage(image.url)}
          className={`relative size-[4.5rem] shrink-0 overflow-hidden rounded-[var(--radius-control)] border bg-[var(--color-surface-chip)] transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] ${
            imageSrc === image.url
              ? 'ring-[var(--color-brand-primary)]/40 border-[var(--color-brand-primary)] ring-2'
              : 'border-[var(--color-border-primary)] hover:border-[var(--color-border-control)]'
          }`}
          aria-label={image.name || t('추가 이미지 보기', 'View photo')}
          aria-pressed={imageSrc === image.url}
        >
          {typeof image.thumbnailUrl === 'string' && image.thumbnailUrl.trim() && !failedAdditionalImages[image.url] ? (
            <PosterImage
              src={image.thumbnailUrl}
              alt=''
              sizes='72px'
              onError={() => onAdditionalImageError(image.url)}
            />
          ) : (
            <CultureImageFallback title={culture.title} classification={culture.classification} ratio={1} decorative />
          )}
        </button>
      ))}
    </div>
  );
};
