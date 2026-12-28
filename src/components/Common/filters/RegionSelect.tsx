'use client';

import { formatRegionName } from '@/i18n/koreanNames';
import { useI18n } from '@/i18n/useI18n';

import { FilterSelect } from './FilterSelect';

interface RegionSelectProps {
  region: string;
  regionOptions: string[];
  onChange: (region: string) => void;
  size?: 'sm' | 'md';
  className?: string;
}

export const RegionSelect = ({ region, regionOptions, onChange, size, className }: RegionSelectProps) => {
  const { locale, t } = useI18n();
  return (
    <FilterSelect
      label={t('지역 필터', 'Area filter')}
      value={region}
      options={[
        { value: 'all', label: t('전국 전체', 'All of Korea') },
        ...regionOptions.map(option => ({ value: option, label: formatRegionName(option, locale) })),
      ]}
      onChange={onChange}
      size={size}
      className={className}
    />
  );
};
