'use client';

import { formatClassification } from '@/i18n/koreanNames';
import { useI18n } from '@/i18n/useI18n';

import clsx from 'clsx';

interface CultureCategoryBadgeProps {
  classification?: string | null;
  className?: string;
}

const CultureCategoryBadge = ({ classification, className = 'px-1.5 py-0.5 text-xs' }: CultureCategoryBadgeProps) => {
  const { locale } = useI18n();
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-[var(--radius-control)] bg-[var(--color-surface-chip)] font-bold leading-tight text-[var(--color-text-primary)]',
        className
      )}
    >
      {formatClassification(classification, locale)}
    </span>
  );
};

export default CultureCategoryBadge;
