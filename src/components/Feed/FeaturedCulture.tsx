'use client';

import DetailNavigationSkeleton from '@/components/Common/DetailNavigationSkeleton';
import PosterImage from '@/components/Common/PosterImage';
import SaveCultureButton from '@/components/Common/SaveCultureButton';
import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureListItem } from '@/types/culture';
import { getCultureTimingStatus } from '@/utils/cultureTimingStatus';

import Link from 'next/link';

interface FeaturedCultureProps {
  culture: FormattedCultureListItem;
  onOpenCulture: (culture: FormattedCultureListItem) => void;
}

const FeaturedCulture = ({ culture, onOpenCulture }: FeaturedCultureProps) => {
  const { href, locale, t } = useI18n();
  const timing = getCultureTimingStatus(culture.startDate, culture.endDate, new Date(), locale);

  return (
    <article className='relative mb-5 lg:max-w-xl rounded-[var(--radius-panel)] border border-[var(--color-border-primary)] bg-[var(--color-surface-secondary)] shadow-[0_4px_14px_#17120d14]'>
      <Link
        href={href(`/cultures/${culture.id}`)}
        prefetch={false}
        onClick={() => onOpenCulture(culture)}
        className='flex items-center gap-3 rounded-[inherit] p-2.5 pr-12 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]'
      >
        <span className='walk-art relative block h-24 w-[4.25rem] shrink-0 overflow-hidden bg-[var(--color-surface-chip)]'>
          <PosterImage src={culture.mainImage} alt='' aria-hidden='true' sizes='68px' quality={65} />
        </span>
        <span className='flex min-w-0 flex-col gap-0.5'>
          <span className='text-xs font-extrabold text-[var(--color-accent-text)]'>
            {t('추천', 'Pick')}
            {timing && ` ✦ ${timing.text}`}
          </span>
          <strong className='line-clamp-2 text-base font-extrabold leading-snug'>{culture.title}</strong>
          <span className='truncate text-[0.8125rem] text-[var(--color-text-secondary)]'>{culture.place}</span>
          <span className='truncate text-[0.8125rem] font-bold'>{culture.useFee || culture.displayPrice}</span>
        </span>
        <DetailNavigationSkeleton />
      </Link>
      <SaveCultureButton culture={culture} />
    </article>
  );
};

export default FeaturedCulture;
