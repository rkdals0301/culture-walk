'use client';

import { useI18n } from '@/i18n/useI18n';
import { getCultureTone } from '@/utils/cultureCategory';
import { getPosterLines } from '@/utils/posterLettering';

import clsx from 'clsx';

interface CultureImageFallbackProps {
  title: string;
  classification?: string;
  /** Printed at the foot of the poster. Leave out for thumbnails. */
  details?: Array<string | null | undefined>;
  decorative?: boolean;
  /** Height of the frame relative to its width. */
  ratio?: number;
}

const TONE_CLASS_NAMES = {
  education: 'bg-[var(--color-category-education-surface)] text-[var(--color-category-education-text)]',
  exhibition: 'bg-[var(--color-category-exhibition-surface)] text-[var(--color-category-exhibition-text)]',
  festival: 'bg-[var(--color-category-festival-surface)] text-[var(--color-category-festival-text)]',
  performance: 'bg-[var(--color-category-performance-surface)] text-[var(--color-category-performance-text)]',
  other: 'bg-[var(--color-category-neutral-surface)] text-[var(--color-category-neutral-text)]',
} as const;

/** Events without artwork get a poster lettered from their own title. */
const CultureImageFallback = ({
  title,
  classification,
  details = [],
  decorative = false,
  ratio = 1.41,
}: CultureImageFallbackProps) => {
  const { t } = useI18n();
  const footer = details.filter(Boolean);
  const lines = getPosterLines(title, { maxHeight: ratio * 100 - (footer.length > 0 ? 40 : 16) });

  return (
    <div
      className='size-full overflow-hidden'
      style={{ containerType: 'inline-size' }}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : t(`${title}, 대표 이미지 없음`, `${title}, no image available`)}
      aria-hidden={decorative ? true : undefined}
    >
      <div
        className={clsx(
          'flex size-full flex-col justify-between p-[7cqw]',
          TONE_CLASS_NAMES[getCultureTone(classification)]
        )}
      >
        <div className='font-poster leading-none'>
          {lines.map((line, index) => (
            <span key={index} className='block whitespace-nowrap' style={{ fontSize: `${line.size}cqw` }}>
              {line.text}
            </span>
          ))}
        </div>
        {footer.length > 0 && (
          <div className='text-[clamp(0.75rem,7cqw,1.25rem)] font-bold leading-[1.35]'>
            {footer.map((detail, index) => (
              <span key={index} className='block truncate'>
                {detail}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CultureImageFallback;
