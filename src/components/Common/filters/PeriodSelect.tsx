'use client';

import { CULTURE_PERIOD_OPTIONS, type CulturePeriodKey, isCulturePeriodKey } from '@/utils/culturePeriod';

import { FilterSelect } from './FilterSelect';

interface PeriodSelectProps {
  period: CulturePeriodKey;
  onChange: (period: CulturePeriodKey) => void;
  size?: 'sm' | 'md';
  className?: string;
}

const OPTIONS = CULTURE_PERIOD_OPTIONS.map(option => ({ value: option.key, label: option.label }));

export const PeriodSelect = ({ period, onChange, size, className }: PeriodSelectProps) => (
  <FilterSelect
    label='날짜 필터'
    value={period}
    options={OPTIONS}
    onChange={value => {
      if (isCulturePeriodKey(value)) onChange(value);
    }}
    size={size}
    className={className}
    isActive={period !== 'all'}
  />
);
