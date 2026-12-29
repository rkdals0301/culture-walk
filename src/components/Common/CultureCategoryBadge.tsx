'use client';

import { formatClassification } from '@/i18n/koreanNames';
import { useI18n } from '@/i18n/useI18n';
import { getCultureTone } from '@/utils/cultureCategory';

import clsx from 'clsx';

interface CultureCategoryBadgeProps {
  classification?: string | null;
  className?: string;
}

const getToneClassName = (classification?: string | null) => {
  switch (getCultureTone(classification)) {
    case 'education':
      return 'bg-[var(--color-category-education-surface)] text-[var(--color-category-education-text)]';
    case 'exhibition':
      return 'bg-[var(--color-category-exhibition-surface)] text-[var(--color-category-exhibition-text)]';
    case 'performance':
      return 'bg-[var(--color-category-performance-surface)] text-[var(--color-category-performance-text)]';
    case 'festival':
      return 'bg-[var(--color-category-festival-surface)] text-[var(--color-category-festival-text)]';
    default:
      return 'bg-[var(--color-category-neutral-surface)] text-[var(--color-category-neutral-text)]';
  }
};

const CultureCategoryBadge = ({ classification, className = 'px-1.5 py-0.5 text-xs' }: CultureCategoryBadgeProps) => {
  const { locale } = useI18n();
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 font-bold leading-tight',
        getToneClassName(classification),
        className
      )}
    >
      {formatClassification(classification, locale)}
    </span>
  );
};

export default CultureCategoryBadge;
