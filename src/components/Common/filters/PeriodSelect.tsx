'use client';

import { useI18n } from '@/i18n/useI18n';
import { CULTURE_PERIOD_OPTIONS, type CulturePeriodKey, isCulturePeriodKey } from '@/utils/culturePeriod';

import { FilterSelect } from './FilterSelect';

interface PeriodSelectProps {
  period: CulturePeriodKey;
  onChange: (period: CulturePeriodKey) => void;
  size?: 'sm' | 'md';
  className?: string;
}

export const PeriodSelect = ({ period, onChange, size, className }: PeriodSelectProps) => {
  const { t } = useI18n();
  return (
    <FilterSelect
      label={t('날짜 필터', 'Date filter')}
      value={period}
      options={CULTURE_PERIOD_OPTIONS.map(option => ({ value: option.key, label: t(option.label, option.labelEn) }))}
      onChange={value => {
        if (isCulturePeriodKey(value)) onChange(value);
      }}
      size={size}
      className={className}
      isActive={period !== 'all'}
    />
  );
};
