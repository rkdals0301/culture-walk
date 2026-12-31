'use client';

import { useIsCultureSaved } from '@/hooks/useSavedCultures';
import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureDetail, FormattedCultureListItem } from '@/types/culture';
import { MAX_SAVED_CULTURES, savedCulturesStore } from '@/utils/savedCultures';

import { toast } from 'react-toastify';

import clsx from 'clsx';
import { Heart } from 'lucide-react';

interface SaveCultureButtonProps {
  culture: FormattedCultureListItem | FormattedCultureDetail;
  variant?: 'poster' | 'header' | 'chip';
}

const VARIANT_CLASS_NAMES = {
  poster: 'pointer-events-auto absolute top-0 right-0 z-10 size-11',
  header:
    'size-11 text-[var(--color-text-primary)] hover:bg-[var(--color-surface-chip)] hover:text-[var(--color-text-primary)]',
  chip: 'rounded-[var(--radius-control)] min-h-11 shrink-0 gap-1 border border-[var(--color-border-primary)] bg-[var(--color-surface-secondary)] px-3 text-xs font-bold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-chip)]',
} as const;

const SaveCultureButton = ({ culture, variant = 'poster' }: SaveCultureButtonProps) => {
  const { t } = useI18n();
  const isSaved = useIsCultureSaved(culture.id);

  const handleToggle = () => {
    const result = savedCulturesStore.toggle(culture);
    if (result === 'full')
      toast.error(
        t(`찜은 ${MAX_SAVED_CULTURES}개까지 할 수 있습니다.`, `You can save up to ${MAX_SAVED_CULTURES} events.`)
      );
    if (result === 'unavailable')
      toast.error(t('이 브라우저에서는 찜을 저장할 수 없습니다.', 'This browser cannot save events.'));
  };

  const icon = (
    <Heart
      aria-hidden='true'
      className={clsx('size-5', isSaved && 'fill-current text-[var(--color-accent-primary)]')}
      strokeWidth={2}
    />
  );

  return (
    <button
      type='button'
      onClick={handleToggle}
      aria-pressed={isSaved}
      aria-label={t(`${culture.title} 찜하기`, `Save ${culture.title}`)}
      className={clsx(
        'group/save flex items-center justify-center transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)] active:scale-95',
        VARIANT_CLASS_NAMES[variant]
      )}
    >
      {variant === 'poster' ? (
        <span className='flex size-8 items-center justify-center rounded-full bg-[var(--color-surface-primary)] text-[var(--color-text-primary)] group-hover/save:bg-[var(--color-surface-chip)]'>
          {icon}
        </span>
      ) : (
        icon
      )}
      {variant === 'chip' && <span aria-hidden='true'>{t('찜', 'Save')}</span>}
    </button>
  );
};

export default SaveCultureButton;
